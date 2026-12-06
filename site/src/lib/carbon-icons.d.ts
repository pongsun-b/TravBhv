// Types for the per-icon files of @carbon/icons, which ships none. Each file exports one plain object.
declare module '@carbon/icons/es/*' {
  const icon: {
    elem: 'svg';
    attrs: { xmlns: string; viewBox: string; fill: string; width: number; height: number };
    content: { elem: string; attrs: Record<string, string | number> }[];
    name: string;
    size: number;
  };
  export default icon;
}
