import { Router } from 'express';
import multer from 'multer';
import { ValidationError } from '../core/errors';
import { ALLOWED_IMAGE_TYPES, imageTypeOf, type ImageStorage } from '../infrastructure/storage/imageStorage';
import { requireProductEditor } from './middleware/auth';

/** Product image upload for sellers: memory buffer, 5 MB cap, image MIME whitelist, magic-byte check. */
export function createUploadRouter(storage: ImageStorage) {
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
  const r = Router();
  r.post('/images', requireProductEditor, upload.single('image'), (req, res) => {
    const file = req.file;
    if (!file) throw new ValidationError('Choose an image to upload');
    if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) throw new ValidationError('Use a JPG, PNG, WEBP or GIF image');
    const type = imageTypeOf(file.buffer);
    if (!type) throw new ValidationError('The file is not a valid image');
    res.status(201).json({ url: storage.save(file.buffer, type) });
  });
  return r;
}
