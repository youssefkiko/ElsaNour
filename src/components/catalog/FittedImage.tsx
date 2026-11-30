import Image from "next/image";

type Props = {
  src: string;
  alt: string;
  sizes: string;
  preload?: boolean;
  /** Extra classes for the photo itself (e.g. a hover zoom). */
  className?: string;
};

/**
 * A product photo shown whole, exactly as the owner uploaded it (owner request, 2026-11-30:
 * never crop). It sits in its frame with a soft, blurred copy of itself filling the empty
 * sides, so tall, wide and square photos all look finished. Needs a sized, relative parent.
 */
export function FittedImage({ src, alt, sizes, preload, className = "" }: Props) {
  return (
    <>
      <Image
        src={src}
        alt=""
        aria-hidden="true"
        fill
        sizes="48px"
        className="scale-110 object-cover opacity-70 blur-2xl"
      />
      <Image src={src} alt={alt} fill preload={preload} sizes={sizes} className={`object-contain ${className}`} />
    </>
  );
}
