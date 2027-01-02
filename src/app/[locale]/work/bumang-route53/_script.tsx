import type { WorkDetailConfig, WorkDetailContent } from "@/types/work";
import bannerImage from "@/assets/works/compressed/bumangRoute53.webp";

const BUMANG_ROUTE53_KO: WorkDetailContent = {
  backToList: "목록으로 돌아가기",
  left: {
    badge: ["이 블로그", "풀스택으로", "만들었어요."],
    summary: {
      title: "프로젝트 요약",
      period: {
        label: "시작일",
        value: "2024.12. -",
      },
      position: {
        label: "포지션",
        value: "풀스택",
      },
      techStack: {
        label: "테크스택",
        value: [
          { label: "Next.js", category: "interface" },
          { label: "Tailwind", category: "styling" },
          { label: "Next-intl(i18n)", category: "tools" },
          { label: "Gsap", category: "styling" },
          { label: "Shadcn/ui", category: "interface" },
          { label: "Nest.js", category: "server" },
          { label: "TypeORM", category: "data" },
          { label: "Postgresql", category: "data" },
          { label: "Docker/DockerCompose", category: "tools" },
          { label: "AWS EC2", category: "tools" },
          { label: "AWS S3", category: "tools" },
        ],
      },
      team: {
        label: "팀 구성",
        value: [{ role: "풀스택", amount: 1 }],
      },
      relatedLink: {
        label: "관련링크",
        value: [
          {
            name: "서비스",
            value: "https://www.bumang.xyz",
            icon: "link" as const,
          },
          {
            name: "데모 글쓰기",
            value: "/blog/demo",
            icon: "link" as const,
          },
        ],
      },
    },
  },
  right: {
    title: "버망's 인터랙티브 포트폴리오 & 블로그",
    desc: "버망의 아티클과 그림 기록용 블로그입니다. ROUTE53인 이유가 혹시 궁금하신가요? 제 닉네임 옆에 길이가 비슷한 IT용어(특히 네트워크 용어)를 붙이고 싶었는데, 아마존의 도메인 서비스인 ROUTE53을 가져오기로 했습니다. 뭔가 있어보여서요. 데모 글쓰기에서는 로그인 없이도 제가 쓰는 편집기를 써볼 수 있어요. 작성한 내용은 저장되거나 발행되지 않아요.",
  },
};

const BUMANG_ROUTE53_EN: WorkDetailContent = {
  backToList: "Back to List",
  left: {
    badge: ["This blog", "was built", "full-stack."],
    summary: {
      title: "Project Summary",
      period: {
        label: "Start Date",
        value: "2024.12. -",
      },
      position: {
        label: "Position",
        value: "Full-stack",
      },
      techStack: {
        label: "Tech Stack",
        value: [
          { label: "Next.js", category: "interface" },
          { label: "Tailwind", category: "styling" },
          { label: "Next-intl(i18n)", category: "tools" },
          { label: "Gsap", category: "styling" },
          { label: "Shadcn/ui", category: "interface" },
          { label: "Nest.js", category: "server" },
          { label: "TypeORM", category: "data" },
          { label: "Postgresql", category: "data" },
          { label: "Docker/DockerCompose", category: "tools" },
          { label: "AWS EC2", category: "tools" },
          { label: "AWS S3", category: "tools" },
        ],
      },
      team: {
        label: "Team Size",
        value: [{ role: "Full-stack", amount: 1 }],
      },
      relatedLink: {
        label: "Related Links",
        value: [
          {
            name: "Service",
            value: "https://www.bumang.xyz",
            icon: "link" as const,
          },
          {
            name: "Try the editor",
            value: "/blog/demo",
            icon: "link" as const,
          },
        ],
      },
    },
  },
  right: {
    title: "Bumang's Interactive Portfolio & Blog",
    desc: "This is Bumang's blog for recording articles and artwork. Wondering why it's called ROUTE53? I wanted to attach an IT term (especially a network term) of similar length next to my nickname, so I chose Amazon's domain service ROUTE53. It sounds professional. You can try the editor I use without signing in. The demo does not save or publish your work.",
  },
};

export const BUMANG_ROUTE53_CONFIG: WorkDetailConfig = {
  title: "BUMANG ROUTE53",
  bannerImage,
  content: {
    ko: BUMANG_ROUTE53_KO,
    en: BUMANG_ROUTE53_EN,
  },
};
