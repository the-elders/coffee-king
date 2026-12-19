import americano from "./images/americano-ice.png";
import latte from "./images/cafe-latte-ice.png";
import type { MenuItem } from "./menu";

const imageUrl = (image: string | { src: string }) =>
  typeof image === "string" ? image : image.src;

export const menuFixture = [
  {
    id: "americano-hot",
    name: "아메리카노 (HOT)",
    description: "깔끔하고 깊은 커피 풍미를 담은 기본 메뉴",
    price: 2000,
    soldOut: false,
    optionGroups: [
      {
        id: "americano-hot-shot",
        title: "샷 추가",
        selection: "single",
        options: [
          { id: "americano-hot-shot-none", label: "없음", price: 0 },
          { id: "americano-hot-shot-one", label: "1개", price: 500 },
        ],
      },
    ],
  },
  {
    id: "americano-ice",
    name: "아메리카노 (ICE)",
    imageUrl: imageUrl(americano),
    description: "시원하게 즐기는 진한 에스프레소와 얼음",
    price: 2000,
    soldOut: false,
    optionGroups: [
      {
        id: "americano-ice-shot",
        title: "샷 추가",
        selection: "single",
        options: [
          { id: "americano-ice-shot-none", label: "없음", price: 0 },
          { id: "americano-ice-shot-one", label: "1개", price: 500 },
        ],
      },
    ],
  },
  {
    id: "cafe-latte-ice",
    name: "카페라떼 (ICE)",
    imageUrl: imageUrl(latte),
    description: "부드러운 우유와 에스프레소의 조화",
    price: 3000,
    soldOut: false,
    optionGroups: [
      {
        id: "cafe-latte-ice-cup",
        title: "컵 선택",
        selection: "single",
        options: [
          { id: "cafe-latte-ice-cup-personal", label: "일회용", price: 0 },
          { id: "cafe-latte-ice-cup-reusable", label: "리유저블", price: 0 },
        ],
      },
    ],
  },
  {
    id: "matcha-latte",
    name: "말차라떼",
    description: "쌉싸름한 말차와 부드러운 우유",
    price: 3500,
    soldOut: true,
    optionGroups: [],
  },
] satisfies readonly MenuItem[];
