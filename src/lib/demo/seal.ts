/** 체험용 직인. 인증서에 찍힌 모양을 보여 주려고 지어낸 그림입니다. */
export function drawDemoSeal(): string {
  const letters = [
    ["체", 146, 92],
    ["험", 146, 178],
    ["교", 54, 92],
    ["회", 54, 178],
  ]
    .map(
      ([ch, x, y]) =>
        `<text x="${x}" y="${y}" text-anchor="middle" font-family="serif" font-weight="700" font-size="82">${ch}</text>`
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><g fill="#c8202b"><path fill-rule="evenodd" d="M10 4h180a8 8 0 0 1 8 8v176a8 8 0 0 1-8 8H10a8 8 0 0 1-8-8V12a8 8 0 0 1 8-8Zm4 11v170h172V15Z"/>${letters}</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
