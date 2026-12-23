/**
 * 종이 카드가 없는 분을 위해 앱에 넣어 둔 말씀카드. 그림은 public/cards/에 있습니다.
 * - 그림은 이 앱을 위해 새로 그린 것이고, 글씨는 고운바탕(SIL OFL)입니다.
 * - 말씀은 개역개정판과 글자가 똑같은 개역한글판 구절만 씁니다. 개역한글판은 저작재산권 보호기간이
 *   끝났지만, 개역개정판에만 있는 문장은 한 절이라도 대한성서공회의 허락을 받아야 합니다.
 */

export interface SampleCard {
  id: string;
  reference: string;
  verse: string;
}

export const SAMPLE_CARDS: SampleCard[] = [
  {
    id: "meadow",
    reference: "민수기 6:24",
    verse: "여호와는 네게 복을 주시고 너를 지키시기를 원하며",
  },
  {
    id: "dawn",
    reference: "이사야 60:1",
    verse:
      "일어나라 빛을 발하라 이는 네 빛이 이르렀고 여호와의 영광이 네 위에 임하였음이니라",
  },
  {
    id: "sea",
    reference: "시편 46:1",
    verse: "하나님은 우리의 피난처시요 힘이시니 환난 중에 만날 큰 도움이시라",
  },
  {
    id: "flowers",
    reference: "고린도전서 16:14",
    verse: "너희 모든 일을 사랑으로 행하라",
  },
  {
    id: "mountain",
    reference: "빌립보서 4:13",
    verse: "내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라",
  },
  {
    id: "autumn",
    reference: "시편 136:1",
    verse: "여호와께 감사하라 그는 선하시며 그 인자하심이 영원함이로다",
  },
  {
    id: "lamp",
    reference: "시편 119:105",
    verse: "주의 말씀은 내 발에 등이요 내 길에 빛이니이다",
  },
  {
    id: "wheat",
    reference: "시편 126:5",
    verse: "눈물을 흘리며 씨를 뿌리는 자는 기쁨으로 거두리로다",
  },
];

/** 고르는 화면에 쓰는 작은 그림 */
export function sampleThumbnail(card: SampleCard): string {
  return `/cards/small/${card.id}.webp`;
}

export async function loadSampleCard(card: SampleCard): Promise<Blob> {
  const res = await fetch(`/cards/${card.id}.webp`);
  if (!res.ok) throw new Error("준비된 말씀카드를 불러오지 못했습니다.");
  return res.blob();
}
