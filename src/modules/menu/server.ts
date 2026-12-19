import "server-only";

export async function getDevelopmentMenu() {
  if (process.env.NODE_ENV !== "development") {
    return null;
  }

  const { menuFixture } = await import("./domain/menuFixture");
  return menuFixture;
}
