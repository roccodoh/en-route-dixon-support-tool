import { memo } from 'react'
import { h40Boundary, meridianWest, rerouteFixes } from '../simulation/config'

// Digitized schematically from the Academy chart and the photographed scope.
// Shared fixes are vertices of the drawn airways as well as symbol anchors.
const fixes = {
  MHZ: [508, 579],
  SQS: rerouteFixes.SQS,
  IGB: rerouteFixes.IGB,
  MEI: [851, 582],
  MLU: [44, 549],
  GLH: [305, 291],
  MCB: [497, 847],
  HEZ: [185, 810],
  MON: [107, 266],
  JAN: [511, 603],
  MLUap: [64, 573],
  HKS: [485, 605],
  GWO: [513, 298],
  TVR: [287, 579],
  VKS: [305, 624],
  '0M8': [244, 464],
  '1M2': [410, 372],
  WOOD: [112, 355],
  DESKE: [414, 460],
  WOSBU: [461, 511],
  BOOSI: [489, 444],
  ROMAR: [491, 663],
  FANEN: [576, 579],
  ECESU: [555, 549],
  BARNE: [332, 717],
  HEDUD: [373, 570],
  STUEE: [160, 555],
  WOVAS: [103, 553],
  MIZZE: [686, 736],
  UBABY: [520, 211],
  IBUFFY: [506, 160],
  TEock: [511, 270],
  KLLQ: [164, 248],
  KJVW: [465, 611],
  TKH: [271, 619],
  KMCB: [458, 855],
} satisfies Record<string, readonly number[]>

const airways = [
  'M-20 546 L44 549 508 579 851 582 930 581', // V18
  'M-22 480 L127 510 508 579 L851 582', // J4-20
  'M-25 274 L305 291 472 308 861 294 927 293', // J52 / V278
  'M305 291 L508 579',
  'M420 -20 L472 308 508 579 491 663 497 847 500 952',
  'M575 -12 L472 308',
  'M542 -15 L472 308 481 564 481 788 497 847',
  'M141 940 L185 810 508 579 861 294 945 228', // V245
  'M508 579 L686 736 782 831 900 934',
  'M472 308 L348 37 325 -15',
  'M44 549 L-15 595',
  'M305 291 L143 146 12 58',
  'M44 549 L118 360 164 248',
  'M185 810 L44 549 10 410',
  'M185 810 L75 948',
  'M497 847 L709 847 930 846',
  'M305 291 L164 248 1 237',
  'M861 294 L851 582 787 843',
  'M861 294 L795 95',
]
const perimeter = [
  `M-20 280 L76 390 126 513 ${h40Boundary.from.join(' ')} ${h40Boundary.to.join(' ')} 300 735 480 783 846 796 925 845`,
  'M-70 728 L29 629 66 602 146 604',
]
const internal = [
  'M-16 454 L53 447 89 436 147 418 183 444 202 473 196 541 172 623 119 652 56 668 -17 642',
  'M126 513 L146 512 201 474 398 351 431 193 476 194 547 194 545 334',
  'M-30 55 L57 85 120 107 180 85 220 44 241 -9',
  'M-10 171 L37 146 78 163 72 254',
  'M63 -12L61 87 124 106 128 172 201 174 250 159 303 78',
  'M213 -20 L245 35 292 87 331 137 431 176 431 193',
  'M478 -20 L478 70 477 194',
  'M478 53L540 71 588 63 620 19',
  'M682 -16 L740 9 822 54 930 113',
  'M908 142L870 152 819 134 769 191 747 273',
  'M384 574 L423 495 562 495 644 579 600 689 453 700 384 598 Z',
  'M547 334 L537 406 545 459 561 532 564 785',
  'M564 785 L577 934',
  'M216 708 L224 685 266 725',
  'M285 943 L288 858 360 757',
  'M564 785 L633 713 691 704 770 812 799 901',
  'M900 400L852 392 787 394 727 487 680 596 714 656 781 672 862 647 902 651',
  'M846 796 L853 621 927 565',
]
// Short strokes at known airway intersections and fixes, as on the scope photographs.
const unnamed = [
  [40, 279],
  [87, 282],
  [141, 283],
  [224, 286],
  [268, 289],
  [346, 295],
  [401, 302],
  [552, 305],
  [632, 302],
  [725, 299],
  [825, 295],
  [323, 317],
  [357, 366],
  [389, 412],
  [439, 481],
  [477, 533],
  [429, 62],
  [445, 157],
  [454, 213],
  [468, 281],
  [480, 377],
  [497, 490],
  [94, 500],
  [240, 534],
  [310, 548],
  [407, 561],
  [436, 575],
  [68, 551],
  [198, 559],
  [258, 562],
  [318, 567],
  [609, 579],
  [686, 581],
  [790, 582],
  [221, 784],
  [270, 750],
  [390, 663],
  [428, 636],
  [589, 516],
  [647, 467],
  [699, 426],
  [751, 383],
  [805, 341],
  [530, 600],
  [606, 666],
  [656, 709],
  [495, 743],
  [496, 783],
  [390, 129],
  [350, 41],
  [551, 69],
  [110, 382],
  [67, 490],
  [94, 656],
  [135, 719],
  [228, 860],
  [532, 847],
  [635, 847],
  [88, 38],
  [201, 57],
  [287, 64],
  [478, 115],
  [679, 62],
  [788, 99],
  [126, 119],
  [329, 157],
  [354, 196],
  [16, 187],
  [99, 205],
  [215, 238],
  [266, 246],
  [531, 229],
  [578, 239],
  [702, 225],
  [823, 254],
  [857, 229],
  [75, 317],
  [181, 316],
  [332, 337],
  [575, 367],
  [771, 378],
  [838, 423],
  [240, 397],
  [81, 415],
  [224, 433],
  [51, 482],
  [351, 463],
  [652, 460],
  [693, 514],
  [779, 574],
  [119, 592],
  [282, 610],
  [381, 631],
  [32, 667],
  [314, 688],
  [588, 668],
  [811, 693],
  [446, 742],
  [90, 771],
  [544, 811],
  [621, 878],
  [788, 897],
]
const sectorLabels = [
  [218, 377, '67'],
  [56, 460, 'F30'],
  [211, 669, '66'],
  [118, 712, 'H40'],
  [383, 809, 'H27'],
  [733, 491, '65'],
  [347, 155, '15'],
  [663, 210, '12'],
] as const

export const Airspace = memo(function Airspace() {
  return (
    <g
      className="airspace"
      id="sector-map"
      aria-label="Schematic Sector 66 Jackson Low training map"
    >
      <defs>
        <path id="intersection" d="M-3.1 -2.4L3.1 -2.4 0 3Z M-2.6 2.6L2.6 -2.6" />
        <path
          id="navaid"
          d="M-5 -2.7L0 -5.5 5 -2.7 5 2.7 0 5.5 -5 2.7Z M-2.7 -1.5L0 -3 2.7 -1.5 2.7 1.5 0 3 -2.7 1.5Z"
        />
        <path id="field" d="M0 -4.8V-2M0 2V4.8M-4.8 0H-2M2 0H4.8M-2 -2H2V2H-2Z" />
      </defs>
      <g className="airways">
        {airways.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g className="perimeter">
        {perimeter.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g className="internal">
        {internal.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g className="military">
        <path className="inactive" d="M517 281L555 130 633 19 695 17 809 61 706 173 690 280Z">
          <title>Columbus 3</title>
        </path>
        <path className="inactive" d="M508 777L508 727 614 621 790 625 712 783Z">
          <title>Meridian 2 West</title>
        </path>
        <path d={`M${meridianWest.map((point) => point.join(' ')).join(' L')}Z`} />
        <text x="636" y="422">
          MERIDIAN 1 WEST
          <tspan x="636" dy="12">
            ACTIVE
          </tspan>
          <tspan x="636" dy="12">80B180</tspan>
        </text>
      </g>
      <g className="fixes">
        {Object.entries(fixes).map(([name, [x, y]], i) => (
          <g key={name} transform={`translate(${x} ${y})`}>
            <use href={i < 9 ? '#navaid' : i < 18 || i > 29 ? '#field' : '#intersection'} />
            {[
              'MHZ',
              'SQS',
              'IGB',
              'MEI',
              'MLU',
              'GLH',
              'MCB',
              'HEZ',
              'JAN',
              'GWO',
              'MON',
              'HEDUD',
              'BARNE',
              'BOOSI',
              'MIZZE',
            ].includes(name) && (
              <text x={name === 'MHZ' ? -26 : 7} y={name === 'MHZ' ? -8 : -5}>
                {name.toUpperCase()}
              </text>
            )}
          </g>
        ))}
        {unnamed.map(([x, y]) => (
          <use key={x + ',' + y} x={x} y={y} href="#intersection" />
        ))}
      </g>
      <g className="sector-names">
        {sectorLabels.map(([x, y, label]) => (
          <text key={label} x={x} y={y}>
            {label}
          </text>
        ))}
        <text x="205" y="521" transform="rotate(10 205 521)">
          J4-20
        </text>
        <text x="621" y="496" transform="rotate(-39 621 496)">
          V245
        </text>
      </g>
    </g>
  )
})
