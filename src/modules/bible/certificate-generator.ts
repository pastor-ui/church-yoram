/**
 * 성경 1독 완주 인증서 PNG 생성기 (HTML5 Canvas)
 * - 구약(929장) / 신약(260장) / 성경전체(1,189장) 달성 시 정갈한 인증서 이미지 생성
 */

export type CertificateScope = "ALL" | "OT" | "NT";

export interface CertificateOptions {
  churchName: string;
  memberName: string;
  memberPosition?: string;
  scope: CertificateScope;
  planYear: number;
  completedDateText: string;
}

const SCOPE_META: Record<
  CertificateScope,
  { badge: string; title: string; detail: string }
> = {
  ALL: {
    badge: "성경 1독 완주",
    title: "성경 전체 1독 완주 인증서",
    detail: "구약 39권 · 신약 27권 (총 66권 1,189장)",
  },
  OT: {
    badge: "구약 완독",
    title: "구약 성경 완독 인증서",
    detail: "창세기부터 말라기까지 (구약 39권 929장)",
  },
  NT: {
    badge: "신약 완독",
    title: "신약 성경 완독 인증서",
    detail: "마태복음부터 요한계시록까지 (신약 27권 260장)",
  },
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function generateBibleCertificatePng(
  opts: CertificateOptions
): Promise<Blob> {
  const W = 1200;
  const H = 1680;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("인증서 캔버스를 초기화하지 못했습니다.");
  }

  const meta = SCOPE_META[opts.scope];
  const fontFamily =
    '"Pretendard Variable", "Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

  // 1) 따뜻한 상아빛 배경 그라데이션
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#F8FAFC");
  bg.addColorStop(0.5, "#FFFFFF");
  bg.addColorStop(1, "#F0FDFA");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 2) 외곽 및 내곽 정갈한 테두리
  ctx.strokeStyle = "#0F766E";
  ctx.lineWidth = 6;
  roundRect(ctx, 56, 56, W - 112, H - 112, 36);
  ctx.stroke();

  ctx.strokeStyle = "#99F6E4";
  ctx.lineWidth = 2.5;
  roundRect(ctx, 78, 78, W - 156, H - 156, 26);
  ctx.stroke();

  // 3) 상단 틸 리본 배지
  const badgeW = 340;
  const badgeH = 58;
  roundRect(ctx, (W - badgeW) / 2, 165, badgeW, badgeH, 29);
  ctx.fillStyle = "#F0FDFA";
  ctx.fill();
  ctx.strokeStyle = "#5EEAD4";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#0F766E";
  ctx.font = `700 26px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${opts.planYear} ${meta.badge}`, W / 2, 194);

  // 4) 인증서 제목
  ctx.fillStyle = "#0F172A";
  ctx.font = `800 58px ${fontFamily}`;
  ctx.fillText(meta.title, W / 2, 315);

  // 구분선
  ctx.strokeStyle = "#CCFBF1";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 120, 385);
  ctx.lineTo(W / 2 + 120, 385);
  ctx.stroke();

  // 5) 성도 성함 카드
  const nameCardW = 820;
  const nameCardH = 210;
  roundRect(ctx, (W - nameCardW) / 2, 460, nameCardW, nameCardH, 28);
  ctx.fillStyle = "#F8FAFC";
  ctx.fill();
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#64748B";
  ctx.font = `600 26px ${fontFamily}`;
  ctx.fillText("성   명", W / 2, 520);

  const displayMember = opts.memberPosition
    ? `${opts.memberName} ${opts.memberPosition}`
    : `${opts.memberName} 성도`;
  ctx.fillStyle = "#0F766E";
  ctx.font = `800 62px ${fontFamily}`;
  ctx.fillText(displayMember, W / 2, 600);

  // 6) 달성 내용 본문
  ctx.fillStyle = "#334155";
  ctx.font = `500 32px ${fontFamily}`;
  ctx.fillText("위 성도님께서는 하나님의 말씀을 사모하며", W / 2, 790);
  ctx.fillText("성실하게 말씀을 묵상하여 아래 과정을 완주하셨기에", W / 2, 850);
  ctx.fillText("기쁨과 감사로 이 인증서를 드립니다.", W / 2, 910);

  // 7) 달성 구분 박스
  const detailW = 860;
  const detailH = 120;
  roundRect(ctx, (W - detailW) / 2, 995, detailW, detailH, 24);
  ctx.fillStyle = "#F0FDFA";
  ctx.fill();
  ctx.strokeStyle = "#99F6E4";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#115E59";
  ctx.font = `700 30px ${fontFamily}`;
  ctx.fillText(meta.detail, W / 2, 1055);

  // 8) 성구
  ctx.fillStyle = "#475569";
  ctx.font = `500 26px ${fontFamily}`;
  ctx.fillText(
    "“주의 말씀은 내 발에 등이요 내 길에 빛이니이다”",
    W / 2,
    1215
  );
  ctx.fillStyle = "#94A3B8";
  ctx.font = `600 22px ${fontFamily}`;
  ctx.fillText("시편 119편 105절", W / 2, 1260);

  // 9) 완독 날짜 & 교회명
  ctx.fillStyle = "#475569";
  ctx.font = `600 28px ${fontFamily}`;
  ctx.fillText(opts.completedDateText, W / 2, 1410);

  ctx.fillStyle = "#0F172A";
  ctx.font = `800 42px ${fontFamily}`;
  ctx.fillText(opts.churchName, W / 2, 1495);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("인증서 PNG 생성에 실패했습니다."));
      },
      "image/png",
      1.0
    );
  });
}

export function downloadBlobAsFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
