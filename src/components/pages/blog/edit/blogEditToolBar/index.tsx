"use client";

import { useEffect, useState } from "react";
import { LuChevronLeft as ChevronLeftIcon } from "react-icons/lu";

import { getButtonColorStyle } from "@/utils/styles/filButtonManager";
import { cn } from "@/utils/cn";

import {
  TagCombobox,
  Divider,
  ComboBox,
  FillButton,
} from "@/components/common";
import { useRouter } from "@/i18n/navigation";
import { GroupType, CategoryType } from "@/types";
import { EditorPanel } from "./EditorPanel";
import { useTranslations } from "next-intl";
import { editorReturnPath } from "@/hooks/usePageLeavePrevent";
import { useBlogEditorContext } from "@/contexts/BlogEditorContext";

const BlogEditorToolBar = () => {
  // Context에서 모든 값 가져오기
  const {
    groupLists,
    selectedGroup,
    onChangeSelectedGroup,
    selectedCategory,
    onChangeSelectedCategory,
    selectedTags,
    unselectedTags,
    handleSwitchTags,
  } = useBlogEditorContext();

  // i18n
  const t = useTranslations("blogEdit");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  /**
   * @그룹_변경_시_카테고리_전환
   *
   * selectedCategory가 현재 selectedGroup에 속하지 않을 때만
   * 첫 번째 카테고리로 변경
   */
  useEffect(() => {
    if (!selectedGroup?.categories) return;

    const categoryBelongsToGroup = selectedGroup.categories.some(
      (cat) => cat.id === selectedCategory?.id,
    );

    // 현재 선택된 카테고리가 그룹에 속해있으면 건드리지 않음
    if (categoryBelongsToGroup) return;

    // 카테고리가 그룹에 속하지 않으면 첫 번째 카테고리로 변경
    if (selectedGroup.categories.length > 0) {
      onChangeSelectedCategory(selectedGroup.categories[0]);
    }
    // eslint-disable-next-line
  }, [selectedGroup]);

  /**
   * @버튼_스타일
   */
  const {
    fillStyle: LightFillStyle,
    textStyle: LightTextStyle,
    flexBoxClass,
    // 뒤로가기 = 은은한 서브 버튼. 시맨틱 토큰이 테마별로 자동 반전하므로
    // resolvedTheme 로 JS 분기할 필요 없이 항상 "light"(secondary)로 둔다.
  } = getButtonColorStyle("light");

  /**
   * @뒤로가기_로직
   */
  const router = useRouter();
  const handleGoBack = () => {
    // 브라우저 뒤로가기와 같은 이탈 확인을 거친다.
    if (window.history.state?.blogEditGuard) router.back();
    else router.replace(editorReturnPath());
  };

  return (
    <div className="fixed left-0 top-0 z-10 flex h-14 w-full border-b-[1px] border-border bg-background shadow-sm max-lg:h-auto max-lg:flex-wrap max-lg:pt-1">
      {/* LEFT MODULE */}
      <div className="flex flex-1 items-center pl-1 sm:pl-4">
        {mounted && (
          <FillButton className={LightFillStyle} onClick={handleGoBack}>
            <div className={cn(flexBoxClass, "-translate-x-1")}>
              <ChevronLeftIcon className={LightTextStyle} />
              <span className={cn(LightTextStyle, "max-sm:sr-only")}>
                {t("header.backToList")}
              </span>
            </div>
          </FillButton>
        )}
      </div>

      {/* CENTER MODULE */}
      <div className="flex w-7/12 items-center justify-center gap-3 max-lg:order-last max-lg:w-full max-lg:justify-start max-lg:overflow-x-auto max-lg:border-t max-lg:px-2 max-lg:[&>*]:min-w-0 max-lg:[&>*]:shrink-0">
        {/* GROUP BOX */}
        <ComboBox<GroupType>
          selectedValue={selectedGroup}
          handleChangeSelectedValue={onChangeSelectedGroup}
          // 전체 리스트
          selectingList={groupLists ?? []}
          iconType="folder"
          placeholder={t("header.selectGroup.button")}
          searchPlaceholder={t("header.selectGroup.inputPlaceHolder")}
        />

        <Divider />

        {/* CATEGORY BOX */}
        <ComboBox<CategoryType>
          selectedValue={selectedCategory}
          handleChangeSelectedValue={onChangeSelectedCategory}
          // 전체 리스트
          selectingList={selectedGroup?.categories ?? []}
          iconType="menu"
          placeholder={t("header.selectCategory.button")}
          searchPlaceholder={t("header.selectCategory.inputPlaceHolder")}
        />

        <Divider />

        {/* TAG BOX */}
        <TagCombobox
          selectedTags={selectedTags}
          unselectedTags={unselectedTags}
          handleSwitchTags={handleSwitchTags}
        />
      </div>

      {/* RIGHT MODULE */}
      <div className="flex flex-1 items-center justify-end pr-1 sm:pr-4">
        <EditorPanel />
      </div>
    </div>
  );
};

export default BlogEditorToolBar;
