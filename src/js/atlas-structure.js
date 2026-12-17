import { paintLabel } from "./atlas-paint.js";

export function structureView(id, label) {
  return {
    id, label,
    create(host) {
      const { sectionList } = host.index;
      let columns, width, height;
      return {
        camera: null,
        resize(w, h) {
          columns = Math.max(1, Math.min(Math.floor(w / 124), Math.ceil(Math.sqrt(sectionList.length * w / h))));
          width = w / columns;
          height = h / Math.ceil(sectionList.length / columns);
        },
        paint(ctx, { state, tokens, focus }) {
          ctx.font = "500 14px " + tokens["font-sans"];
          ctx.textBaseline = "middle";
          for (const section of sectionList) {
            const x = section.index % columns * width, y = Math.floor(section.index / columns) * height;
            const selected = focus?.anchor.sectionId === section.id;
            ctx.fillStyle = selected ? tokens.raised : tokens.surface;
            ctx.fillRect(x + 3, y + 3, width - 6, height - 6);
            ctx.fillStyle = host.groupColor(section.group);
            ctx.fillRect(x + 3, y + 3, width - 6, Math.min(selected ? 6 : 3, height / 2));
            const title = section.shortTitle ?? section.title;
            if (height >= 28 && ctx.measureText(title).width <= width - 16) {
              ctx.fillStyle = selected || state.hover?.unit.sectionId === section.id ? tokens.fg : tokens["fg-muted"];
              paintLabel(ctx, title, x + 8, y + height / 2 + 1);
            }
          }
        },
        pick(x, y) {
          const section = sectionList[Math.floor(y / height) * columns + Math.floor(x / width)];
          return section ? { type: "section", sectionId: section.id } : null;
        },
        destroy() {},
      };
    },
  };
}
