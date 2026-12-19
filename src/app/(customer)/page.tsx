import { MenuScreen } from "@/modules/menu";
import { getDevelopmentMenu } from "@/modules/menu/server";

export default async function CustomerMenuPage() {
  const menus = await getDevelopmentMenu();
  if (!menus) {
    return <MenuScreen menus={[]} status="error" />;
  }

  return <MenuScreen menus={menus} dataSource="fixture" />;
}
