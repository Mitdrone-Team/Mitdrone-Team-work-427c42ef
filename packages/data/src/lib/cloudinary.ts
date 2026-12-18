import { Cloudinary } from '@cloudinary/url-gen';
import { scale } from '@cloudinary/url-gen/actions/resize';

const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || 'prgigo2n';

const cld = cloudName ? new Cloudinary({ cloud: { cloudName } }) : null;

export function toCloudinaryUrl(publicId: string, width?: number): string {
  if (!cld) {
    // Cloudinary not configured → serve a local placeholder instead of a raw public ID
    return '/placeholders/drone-1.svg';
  }

  const img = cld.image(publicId).format('auto').quality('auto');
  if (width) {
    img.resize(scale().width(width));
  }
  return img.toURL();
}

export { cloudName as CLOUDINARY_CLOUD_NAME };
