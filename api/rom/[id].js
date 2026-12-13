import { requireUser } from '../../lib/auth.js';
import { folderId, getDrive } from '../../lib/drive.js';

export default async function handler(req, res) {
  const user = requireUser(req, res);
  if (!user) return;

  const { id } = req.query;
  if (!id) {
    res.status(400).json({ error: 'Missing romId' });
    return;
  }

  try {
    const drive = getDrive();
    const parent = folderId();
    const fileResponse = await drive.files.get({
      fileId: id,
      fields: 'id, name, size, parents',
      supportsAllDrives: true,
    });
    const file = fileResponse.data;
    if (!file.parents?.includes(parent)) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const range = req.headers.range;
    const requestHeaders = {};
    if (range) requestHeaders.Range = range;

    const response = await drive.files.get(
      { fileId: id, alt: 'media', supportsAllDrives: true },
      { responseType: 'stream', headers: requestHeaders }
    );

    // Mirror what Drive actually sent: if it ignored the Range and returned the whole file,
    // answering 206 with a guessed Content-Range would describe the wrong bytes.
    // gaxios 7 hands back a Headers object, so bracket access would always be undefined
    const header = (name) => (typeof response.headers?.get === 'function'
      ? response.headers.get(name)
      : response.headers?.[name]);
    const contentRange = header('content-range');
    const contentLength = header('content-length');
    const partial = response.status === 206 && contentRange;
    res.status(partial ? 206 : 200);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private');
    if (partial) res.setHeader('Content-Range', contentRange);
    // fetch decodes compressed bodies but keeps the compressed length, which would truncate the reply
    if (contentLength && !header('content-encoding')) res.setHeader('Content-Length', contentLength);
    // an error mid-stream would otherwise be unhandled and take the function down
    response.data.on('error', () => {
      console.error('Error streaming ROM');
      res.destroy();
    });
    response.data.pipe(res);
  } catch (error) {
    const status = error.response?.status;
    if (status === 416) {
      res.status(416).send('Requested range not satisfiable');
      return;
    }
    console.error('Error streaming ROM');
    res.status(500).json({ error: 'Internal server error' });
  }
}
