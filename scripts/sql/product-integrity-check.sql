-- 상품 정합성 검사 (variant 없음, option/value 불일치)
-- Supabase SQL Editor 또는 psql에서 수동 실행용
-- pv.id is null: 상품에 변형 없음
-- po.id is null: 변형 옵션이 해당 상품 option을 가리키지 않음
-- pov.id is null: 존재하지 않는 value_id 참조

select p.display_name, p.id as product_id, pv.id as variant_id, po.id as option_id, pov.id as value_id
from products p
         left join product_variants pv on pv.product_id = p.id
         left join product_variant_options pvo on pvo.variant_id = pv.id
         left join product_option_values pov on pov.id = pvo.value_id
         left join product_options po on po.id = pov.option_id and po.product_id = p.id
where pv.id is null
   or po.id is null
   or pov.id is null;
