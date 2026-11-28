/**
 * Marca do Nexus Academic.
 * Decorativa por padrão (alt=""): quase sempre aparece ao lado do nome escrito,
 * e um alt repetido faria o leitor de tela anunciar a marca duas vezes.
 * Passe `alt` quando a imagem estiver sozinha.
 */
export const Logo = ({
  className,
  size,
  alt = "",
}: {
  className?: string;
  size?: number | string;
  alt?: string;
}) => (
  <img
    src="/logo.webp"
    alt={alt}
    width={112}
    height={125}
    decoding="async"
    className={className}
    style={{
      width: size || "100%",
      height: size || "100%",
      objectFit: "contain",
    }}
  />
);
