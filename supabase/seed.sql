insert into public.menus (menu_id, name, description, price, is_sold_out, is_coupon_eligible)
values
  ('americano-hot', '아메리카노 (HOT)', '깔끔하고 깊은 커피 풍미를 담은 기본 메뉴', 2000, false, false),
  ('americano-ice', '아메리카노 (ICE)', '시원하게 즐기는 진한 에스프레소와 얼음', 2000, false, false),
  ('cafe-latte-ice', '카페라떼 (ICE)', '부드러운 우유와 에스프레소의 조화', 3000, false, false),
  ('matcha-latte', '말차라떼', '쌉싸름한 말차와 부드러운 우유', 3500, true, false)
on conflict (menu_id) do update set
  name = excluded.name,
  description = excluded.description,
  price = excluded.price,
  is_sold_out = excluded.is_sold_out,
  is_coupon_eligible = excluded.is_coupon_eligible;

insert into public.menu_options (option_id, group_id, group_title, selection, label, price)
values
  ('americano-hot-shot-none', 'americano-hot-shot', '샷 추가', 'single', '없음', 0),
  ('americano-hot-shot-one', 'americano-hot-shot', '샷 추가', 'single', '1개', 500),
  ('americano-ice-shot-none', 'americano-ice-shot', '샷 추가', 'single', '없음', 0),
  ('americano-ice-shot-one', 'americano-ice-shot', '샷 추가', 'single', '1개', 500),
  ('cafe-latte-ice-cup-personal', 'cafe-latte-ice-cup', '컵 선택', 'single', '일회용', 0),
  ('cafe-latte-ice-cup-reusable', 'cafe-latte-ice-cup', '컵 선택', 'single', '리유저블', 0)
on conflict (option_id) do update set
  group_id = excluded.group_id,
  group_title = excluded.group_title,
  selection = excluded.selection,
  label = excluded.label,
  price = excluded.price;

insert into public.menu_option_links (menu_id, option_id)
values
  ('americano-hot', 'americano-hot-shot-none'),
  ('americano-hot', 'americano-hot-shot-one'),
  ('americano-ice', 'americano-ice-shot-none'),
  ('americano-ice', 'americano-ice-shot-one'),
  ('cafe-latte-ice', 'cafe-latte-ice-cup-personal'),
  ('cafe-latte-ice', 'cafe-latte-ice-cup-reusable')
on conflict (menu_id, option_id) do nothing;
