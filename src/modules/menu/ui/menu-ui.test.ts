import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateMenuTotal, getDefaultOptionSelections } from "../domain/menu";
import { menuFixture } from "../domain/menuFixture";
import { MenuScreen } from "./MenuScreen";
import { BottomActionBar } from "@/shared/ui";

describe("menu screen", () => {
  it("fixture 메뉴와 품절 상태를 표시한다", () => {
    const markup = renderToStaticMarkup(
      createElement(MenuScreen, {
        menus: menuFixture,
        dataSource: "fixture",
        cartBar: createElement(BottomActionBar, {
          label: "장바구니 보기",
          itemCount: 1,
          onClick: () => undefined,
        }),
      }),
    );

    expect(markup).toContain('data-source="fixture"');
    expect(markup).toContain("아메리카노 (HOT)");
    expect(markup).toContain("아메리카노 (ICE)");
    expect(markup).toContain('alt="아메리카노 (ICE)"');
    expect(markup).toContain("americano-ice.png");
    expect(markup).toContain('alt="카페라떼 (ICE)"');
    expect(markup).toContain("cafe-latte-ice.png");
    expect(markup).toContain("말차라떼");
    expect(markup).toContain('aria-label="말차라떼 상품 이미지 없음"');
    expect(markup).toContain("품절");
    expect(markup).toContain("장바구니 보기");
  });

  it("메뉴의 이미지 URL을 사용하고 주소가 없으면 대체 이미지를 표시한다", () => {
    const menu = menuFixture[0];
    if (!menu) {
      throw new Error("fixture 메뉴가 없습니다");
    }

    const renderImage = (imageUrl: string | null) =>
      renderToStaticMarkup(
        createElement(MenuScreen, { menus: [{ ...menu, imageUrl }], dataSource: "api" }),
      );

    const url = "https://example.com/coffee.jpg";
    expect(renderImage(url)).toContain(`src="${url}"`);
    expect(renderImage(url)).toContain(`alt="${menu.name}"`);
    for (const imageUrl of [null, "  "]) {
      const markup = renderImage(imageUrl);
      expect(markup).not.toContain("<img");
      expect(markup).toContain(`${menu.name} 상품 이미지 없음`);
    }
  });

  it("로딩·빈 상태·오류 상태와 재시도 action을 표시한다", () => {
    const loading = renderToStaticMarkup(
      createElement(MenuScreen, { menus: menuFixture, dataSource: "api", status: "loading" }),
    );
    const empty = renderToStaticMarkup(
      createElement(MenuScreen, { menus: [], dataSource: "api", status: "success" }),
    );
    const error = renderToStaticMarkup(
      createElement(MenuScreen, {
        menus: [],
        dataSource: "api",
        status: "error",
        onRetry: () => undefined,
      }),
    );

    expect(loading).toContain('data-variant="loading"');
    expect(loading).toContain("메뉴 불러오는 중");
    expect(empty).toContain('data-variant="empty"');
    expect(empty).toContain("판매 중인 메뉴가 없어요");
    expect(error).toContain('role="alert"');
    expect(error).toContain("다시 시도");
  });

  it("옵션 가격과 수량을 합산한다", () => {
    const firstMenu = menuFixture[0];

    if (!firstMenu) {
      throw new Error("fixture 메뉴가 없습니다");
    }

    const shotGroup = firstMenu.optionGroups[0];
    const shotOption = shotGroup?.options[1];

    if (!shotGroup || !shotOption) {
      throw new Error("fixture 옵션이 없습니다");
    }

    const selections = {
      ...getDefaultOptionSelections(firstMenu),
      [shotGroup.id]: [shotOption.id],
    };

    expect(calculateMenuTotal(firstMenu, selections, 2)).toBe(5000);
  });
});
