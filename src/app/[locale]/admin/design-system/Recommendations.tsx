import { textRoles } from "@/components/ui/textRoles";
import { composite, contrast, hex } from "./color";
import { ContrastTable } from "./ColorGuide";
import { Section, type Inventory } from "./shared";

const references = [
  [
    "Fluent 2",
    "https://fluent2.microsoft.design/design-tokens",
    "값과 역할을 나눕니다. 글 상세에서 날짜와 조회수는 text-tertiary로, 미리보기는 text-secondary로 표시합니다.",
  ],
  [
    "Carbon",
    "https://carbondesignsystem.com/elements/color/overview/",
    "표면에 따라 대비가 달라집니다. muted 위의 보조 문구와 기본 배경의 보조 문구를 따로 검증합니다.",
  ],
  [
    "Atlassian",
    "https://atlassian.design/components/",
    "수량과 상태 표시를 구분합니다. CountBadge와 DraftStatusBadge는 따로 두고 공통 여백과 모서리만 비교합니다.",
  ],
  [
    "SEED",
    "https://seed-design.io/components/notification-badge",
    "읽으면 사라지는 새 소식과 글에 남는 집필 상태의 수명은 다릅니다. 상태 배지에 읽음 처리를 넣지 않습니다.",
  ],
  [
    "Montage",
    "https://montage.wanted.co.kr/docs/components/selection-and-input/form-control/design",
    "Label과 Input, 안내와 오류를 하나의 필드로 묶습니다. 이름·오류 연결과 중복 안내를 키보드와 함께 확인합니다.",
  ],
  [
    "TDS Mobile",
    "https://tossmini-docs.toss.im/tds-mobile/components/segmented-control/",
    "권한 한 개를 고르는 라디오 그룹과 편집기 패널을 바꾸는 탭은 모습을 공유해도 키보드 동작은 구분합니다.",
  ],
  [
    "KRDS",
    "https://www.krds.go.kr/html/site/global/global_07.html",
    "작성 오류는 고칠 위치에 남깁니다. 제목 누락을 잠시 나타나는 토스트만으로 안내하지 않습니다.",
  ],
  [
    "Material 3",
    "https://developer.android.com/develop/ui/compose/designsystems/material3",
    "크기마다 용도를 연결합니다. 본문·제목·라벨을 먼저 정하고 기존 12px와 14px의 쓰임을 나눕니다.",
  ],
  [
    "Apple HIG",
    "https://developer.apple.com/design/human-interface-guidelines/typography",
    "크기를 키워도 의미와 순서가 유지되는지 봅니다. 작은 카드에서 자물쇠와 작성 상태가 잘리면 별도 행을 비교합니다.",
  ],
  [
    "Primer",
    "https://primer.style/product/ui-patterns/saving/",
    "자동 저장의 진행·실패는 지속적으로 표시하고, 체크포인트는 사용자가 요청한 기록으로 구분합니다.",
  ],
];
export default function Recommendations({
  inventory,
}: {
  inventory: Inventory;
}) {
  const light = (name: string) =>
    hex(inventory.theme.find((t) => t.name === name)!.light);
  const white = light("background"),
    meta = light(textRoles.tertiary),
    onRed = light("destructive-foreground");
  const red = light("destructive");
  const examples = [
    {
      title: "원고 삭제 확인 버튼",
      caption: "14px · 기본 상태",
      text: "삭제",
      before: ["#FAFAFA", "#EF4444"],
      after: [onRed, red],
    },
    {
      title: "삭제 버튼 호버",
      caption: "14px · 흰 바탕에서 배경 불투명도 90%",
      text: "삭제",
      before: ["#FAFAFA", composite("#EF4444", "#FFFFFF", 0.9)],
      after: [onRed, composite(red, white, 0.9)],
    },
    {
      title: "글 상세 보조 정보",
      caption: "14px · 기본 배경",
      text: "2027. 01. 02.",
      before: ["#818181", "#FFFFFF"],
      after: [meta, white],
    },
    {
      title: "관리자 그룹 상태 배지",
      caption: "12px · 옅은 배경",
      text: "비활성",
      before: ["#71717A", "#F4F4F5"],
      after: [light(textRoles["on-muted"]), light("muted")],
    },
  ];
  const sizes = inventory.type.filter((r) => r.kind === "size");
  const count = (name?: string) =>
    sizes.reduce((sum, r) => sum + (!name || name === r.name ? r.count : 0), 0);
  return (
    <div className="space-y-10">
      <Section
        title="라이트 테마의 색상 대비 변경"
        description="변경 전 색과 지금 사용하는 색을 비교합니다. 호버 값은 불투명도와 배경색을 합성한 근삿값입니다."
      >
        <div className="divide-y rounded-xl border">
          {examples.map((item) => (
            <div
              key={item.title}
              className="grid grid-cols-2 items-center gap-4 p-4 md:grid-cols-3"
            >
              <div className="col-span-2 md:col-span-1">
                <h3 className="text-sm font-semibold">{item.title}</h3>
                <p className="text-xs text-tertiary">{item.caption}</p>
              </div>
              {[item.before, item.after].map(([color, backgroundColor], i) => (
                <div className="min-w-0" key={i}>
                  <span className="text-xs">
                    {i ? "적용 후" : "적용 전"} ·{" "}
                    <b>{contrast(color, backgroundColor).toFixed(2)}:1</b>
                  </span>
                  <div
                    className="my-1.5 flex min-h-12 items-center justify-center rounded-lg border text-center text-sm font-medium"
                    style={{
                      color,
                      backgroundColor,
                      fontSize: item.caption.startsWith("12") ? 12 : 14,
                    }}
                  >
                    {item.text}
                  </div>
                  <div className="break-words font-mono text-xs text-tertiary">
                    {color} / {backgroundColor}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="text-sm leading-6 text-tertiary">
          각 견본 아래에는 글자색과 배경색을 차례로 표시합니다. 같은 회색도
          바탕에 따라 대비가 달라지므로 기본 배경에는 text-tertiary, 옅은
          배경에는 text-on-muted를 씁니다.
        </p>
      </Section>
      <Section
        title="글자 크기보다 용도를 먼저 선택하기"
        description={
          <>
            글자 크기 참조 {count()}회 중 text-xs는 {count("text-xs")}회,
            text-sm은 {count("text-sm")}회입니다. 같은 크기를 여러 곳에서 쓰므로
            역할별로 나누는 편이 안전합니다.
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            [
              "큰 제목",
              "글 상세 제목은 24px, 768px부터 36px, 1024px부터 48px입니다. 줄 높이는 세 크기 모두 1.4배입니다.",
            ],
            [
              "본문과 미리보기",
              "본문은 16px에 줄 높이 28px를 씁니다. 카드 요약은 14 / 20px입니다. 표와 코드 블록의 기존 줄 간격은 유지합니다.",
            ],
            [
              "메타데이터와 입력 안내",
              "목록 날짜는 12 / 16px, 상세 날짜와 기본 입력 오류 안내는 14 / 20px입니다. 비활성 조작 요소의 글자색은 text-disabled로 구분합니다.",
            ],
            [
              "촘촘한 카드",
              "8~11px의 직접 선언은 적용 위치를 확인합니다. 좁은 배지는 글자 축소보다 불필요한 정보 생략과 줄 이동을 먼저 비교합니다.",
            ],
          ].map(([title, body]) => (
            <div className="rounded-xl border p-5" key={title}>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-tertiary">{body}</p>
            </div>
          ))}
        </div>
      </Section>
      <Section
        title="다른 시스템에서 가져올 기준"
        description="국내외 10곳의 공식 자료를 바탕으로 이 블로그에 적용할 수 있는 방향을 정리했습니다."
      >
        <div className="divide-y">
          {references.map(([name, url, point]) => (
            <div
              key={name}
              className="grid gap-2 py-4 text-sm leading-6 sm:grid-cols-[9rem_1fr]"
            >
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="w-fit font-semibold underline underline-offset-4"
              >
                {name} ↗
              </a>
              <p>{point}</p>
            </div>
          ))}
        </div>
      </Section>
      <ContrastTable theme={inventory.theme} />
    </div>
  );
}
