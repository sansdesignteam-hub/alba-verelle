import images from "@/lib/images.json";

export type ImageName = keyof typeof images;

type Props = {
  name: ImageName;
  alt: string;
  sizes: string;
  /** A different crop for phones and portrait tablets. */
  phone?: { name: ImageName; sizes: string };
  priority?: boolean;
  className?: string;
  imgClassName?: string;
};

export const PHONE = "(max-width: 760px), (max-width: 1100px) and (orientation: portrait)";

export function Picture({ name, alt, sizes, phone, priority, className, imgClassName }: Props) {
  const image = images[name];
  return (
    <picture className={className}>
      {phone && (
        <>
          <source media={PHONE} type="image/avif" srcSet={images[phone.name].avif} sizes={phone.sizes} />
          <source media={PHONE} type="image/webp" srcSet={images[phone.name].webp} sizes={phone.sizes} />
        </>
      )}
      <source type="image/avif" srcSet={image.avif} sizes={sizes} />
      <img
        src={image.src}
        srcSet={image.webp}
        sizes={sizes}
        width={image.width}
        height={image.height}
        alt={alt}
        className={imgClassName}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        draggable={false}
      />
    </picture>
  );
}
