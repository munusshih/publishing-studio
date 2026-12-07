export const templates = [
  {
    id: "announcement",
    name: "Type",
    version: "1",
    load: () => import("./announcement/render.js"),
  },
  {
    id: "media",
    name: "Image",
    version: "1",
    load: () => import("./media/render.js"),
  },
];
