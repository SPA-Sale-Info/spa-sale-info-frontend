/**
 * GarmentShape.tsx - 옷의 형태만 보이는 그림
 *
 * 첫 화면 예시에서 "올린 사진" 자리에 씁니다. 특정 브랜드의 사진을 쓰지 않으려고 직접 그렸습니다.
 * 윗옷은 길이, 목 모양, 앞여밈만 다르고 나머지는 같은 그림입니다.
 */
import type { Shape } from '../utils/pairs';

type Top = { hem: number; neck: 'lapel' | 'collar' | 'crew'; front?: 'buttons' | 'zip'; rib?: boolean; pockets?: boolean };

const TOPS: Record<Exclude<Shape, 'pants' | 'boots'>, Top> = {
  coat: { hem: 352, neck: 'lapel', front: 'buttons', pockets: true },
  raincoat: { hem: 346, neck: 'collar', pockets: true },
  jacket: { hem: 290, neck: 'lapel', front: 'buttons', pockets: true },
  blouson: { hem: 262, neck: 'collar', front: 'zip', rib: true, pockets: true },
  shirt: { hem: 284, neck: 'collar', front: 'buttons' },
  cardigan: { hem: 262, neck: 'crew', front: 'buttons', rib: true },
  knit: { hem: 266, neck: 'crew', rib: true },
};

// 선과 그늘은 옷 색에서 조금만 밝거나 어둡게 해, 세부보다 형태가 먼저 보이게 합니다.
const LIGHT = 'color-mix(in oklab, currentColor 80%, white)';
const DARK = 'color-mix(in oklab, currentColor 80%, black)';
const LINE = { fill: 'none', stroke: LIGHT, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function Upper({ hem, neck, front, rib, pockets }: Top) {
  const long = hem > 300;
  const cuff = long ? 258 : Math.min(hem, 264); // 소매 끝
  const start = { lapel: 168, collar: 90, crew: 80 }[neck]; // 앞여밈이 시작되는 높이
  const buttons = front === 'buttons' ? [0, 1, 2, 3].map(i => start + 20 + i * 42).filter(y => y < Math.min(hem - 20, 280)) : [];
  const side = long ? 84 : 92;
  return (
    // 길이가 달라도 칸 가운데에 비슷한 크기로 놓입니다.
    <g transform={`translate(150 200) scale(${long ? 1.02 : 1.16}) translate(-150 ${-(56 + hem) / 2})`}>
      {[undefined, 'translate(300) scale(-1 1)'].map(mirror => (
        <g key={mirror ?? 'left'} transform={mirror}>
          <path d={`M98 68C78 76 70 84 65 104L34 ${cuff - 8}Q46 ${cuff + 4} 64 ${cuff + 2}L100 150Z`} fill="currentColor" />
          <path d={`M94 92C98 112 98 132 96 156L64 ${cuff + 2}`} {...LINE} stroke={DARK} />
          {rib && <path d={`M37 ${cuff - 24}l33 9`} {...LINE} />}
        </g>
      ))}
      <path d={`M122 56L92 70C90 100 96 130 95 160L${side} ${hem}Q150 ${hem + 7} ${300 - side} ${hem}L205 160C204 130 210 100 208 70L178 56Q150 ${neck === 'crew' ? 82 : 70} 122 56Z`} fill="currentColor" />
      {neck === 'lapel' && <>
        <path d="M122 56Q150 70 178 56L150 168Z" fill={DARK} />
        <path d="M122 56L150 168L178 56M122 56L106 88L119 97L112 108L150 168L188 108L181 97L194 88L178 56" {...LINE} />
      </>}
      {neck === 'collar' && <>
        <path d="M124 54Q150 62 176 54L150 88Z" fill={DARK} />
        <path d="M124 52L150 88L134 101L110 78ZM176 52L150 88L166 101L190 78Z" fill="currentColor" stroke={LIGHT} strokeWidth="2" strokeLinejoin="round" />
      </>}
      {neck === 'crew' && <path d="M113 60Q150 96 187 60" {...LINE} />}
      {(front || neck !== 'crew') && <path d={`M150 ${start}V${hem + 3}`} {...LINE} strokeWidth={front === 'zip' ? 3.5 : 2} />}
      {buttons.map(y => <circle key={y} cx={neck === 'lapel' ? 160 : 150} cy={y} r="3.4" fill={LIGHT} />)}
      {pockets && <path d={`M110 ${hem * 0.5 + 58}l7 34M190 ${hem * 0.5 + 58}l-7 34`} {...LINE} />}
      {rib && <path d={`M92 ${hem - 16}Q150 ${hem - 9} 208 ${hem - 16}`} {...LINE} />}
    </g>
  );
}

export default function GarmentShape({ shape, color, className }: { shape: Shape; color: string; className?: string }) {
  return (
    <svg viewBox="0 0 300 400" className={className} style={{ color }} aria-hidden="true">
      {shape === 'pants' ? <>
        <path d="M102 50H198C206 130 218 250 222 348Q198 356 168 352L151 158L132 352Q102 356 78 348C82 250 94 130 102 50Z" fill="currentColor" />
        <path d="M101 68H199M150 68V156M150 124Q165 120 165 68M104 96Q124 93 126 68M196 96Q176 93 174 68" {...LINE} />
        <circle cx="150" cy="59" r="3.4" fill={LIGHT} />
      </> : shape === 'boots' ? <>
        <path d="M88 126Q82 104 94 104T100 126" {...LINE} stroke="currentColor" strokeWidth="5" />
        <path d="M78 122Q118 132 160 122C158 160 162 192 176 210C198 228 244 228 260 250C266 260 266 270 264 280H72C68 226 82 180 78 122Z" fill="currentColor" />
        <path d="M70 280H266V292Q266 296 260 296H142L136 290H120V296H74Q70 296 70 290Z" fill={DARK} />
        <path d="M104 128L112 196Q124 206 136 196L140 127M176 210Q156 228 146 256" {...LINE} />
      </> : <Upper {...TOPS[shape]} />}
    </svg>
  );
}
