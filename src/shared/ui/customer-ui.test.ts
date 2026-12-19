import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BottomActionBar } from "./BottomActionBar";
import { PageHeader } from "./PageHeader";
import { QuantityControl } from "./QuantityControl";
import { StatePanel } from "./StatePanel";
import { SyncBanner } from "./SyncBanner";

describe("customer shared UI", () => {
  it("StatePanel은 로딩, 빈 상태, 오류를 구분하고 오류 action을 표시한다", () => {
    const loading = renderToStaticMarkup(
      createElement(StatePanel, { variant: "loading", title: "메뉴 불러오는 중" }),
    );
    const empty = renderToStaticMarkup(
      createElement(StatePanel, { variant: "empty", title: "판매 중인 메뉴가 없어요" }),
    );
    const error = renderToStaticMarkup(
      createElement(StatePanel, {
        variant: "error",
        title: "메뉴를 불러오지 못했어요",
        action: createElement("button", { type: "button" }, "다시 시도"),
      }),
    );

    expect(loading).toContain('data-variant="loading"');
    expect(loading).toContain('aria-busy="true"');
    expect(empty).toContain('data-variant="empty"');
    expect(error).toContain('role="alert"');
    expect(error).toContain("다시 시도");
  });

  it("SyncBanner는 마지막 갱신 시각과 갱신 중 비활성 상태를 표시한다", () => {
    const onRetry = vi.fn();
    const markup = renderToStaticMarkup(
      createElement(SyncBanner, {
        lastUpdatedLabel: "오후 2:10",
        onRetry,
        isRefreshing: true,
      }),
    );

    expect(markup).toContain("마지막 갱신: 오후 2:10");
    expect(markup).toContain("갱신 중…");
    expect(markup).toContain("disabled");
    expect(onRetry).not.toHaveBeenCalled();
  });

  it("PageHeader는 뒤로 가기 버튼을 선택적으로 표시한다", () => {
    const withBack = renderToStaticMarkup(
      createElement(PageHeader, {
        title: "장바구니",
        onBack: () => undefined,
        backLabel: "메뉴로 돌아가기",
      }),
    );
    const withoutBack = renderToStaticMarkup(createElement(PageHeader, { title: "메뉴" }));

    expect(withBack).toContain("장바구니");
    expect(withBack).toContain('aria-label="메뉴로 돌아가기"');
    expect(withoutBack).toContain("메뉴");
    expect(withoutBack).not.toContain('aria-label="이전 페이지"');
  });

  it("BottomActionBar는 항목 수와 loading·disabled 상태를 표시한다", () => {
    const markup = renderToStaticMarkup(
      createElement(BottomActionBar, {
        label: "결제하기",
        amountLabel: "2,000원",
        itemCount: 1,
        onClick: () => undefined,
        loading: true,
      }),
    );

    expect(markup).toContain("처리 중…");
    expect(markup).toContain("(1개)");
    expect(markup).toContain("2,000원");
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain("disabled");
  });

  it("QuantityControl은 최소·최대에서 해당 버튼을 비활성화한다", () => {
    const atMin = renderToStaticMarkup(
      createElement(QuantityControl, {
        value: 1,
        min: 1,
        max: 20,
        onDecrease: () => undefined,
        onIncrease: () => undefined,
        ariaLabel: "아메리카노 수량",
      }),
    );
    const atMax = renderToStaticMarkup(
      createElement(QuantityControl, {
        value: 20,
        min: 1,
        max: 20,
        onDecrease: () => undefined,
        onIncrease: () => undefined,
        ariaLabel: "아메리카노 수량",
      }),
    );

    expect(atMin).toContain("아메리카노 수량 줄이기");
    expect(atMin.match(/disabled/g)).toHaveLength(1);
    expect(atMax.match(/disabled/g)).toHaveLength(1);
    expect(atMax).toContain("20");
  });
});
