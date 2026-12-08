// All map positions use the same local SVG units. No geodetic scale is implied.
export type Point = readonly [number, number]
export interface Track {
  id: string
  cid: string
  call: string
  type: string
  altitude: string
  speed: number
  code: string
  filedRoute: string
  destination: string
  from: Point
  to: Point
  label: Point
  flag?: 'R' | 'Y' | 'A'
}

export const flights: Track[] = [
  {
    id: 'aal',
    cid: '247',
    call: 'AAL123',
    type: 'B738/L',
    altitude: '140',
    speed: 360,
    code: '4213',
    filedRoute: 'KATL./.MHZ.J4-20.EIC..KABQ',
    destination: 'KABQ',
    from: [288, 541],
    to: [155, 515],
    label: [25, -45],
  },
  {
    id: 'n84',
    cid: '528',
    call: 'N84KT',
    type: 'BE36/G',
    altitude: '090',
    speed: 165,
    code: '2641',
    filedRoute: 'KABQ./.KGLH..SQS..IGB..KATL',
    destination: 'KATL',
    from: [374, 270],
    to: [433, 289],
    label: [22, 26],
    flag: 'Y',
  },
  {
    id: 'dal',
    cid: '315',
    call: 'DAL452',
    type: 'B739/L',
    altitude: '160',
    speed: 365,
    code: '5352',
    filedRoute: 'KJAN./.MHZ..HEZ..KIAH',
    destination: 'KIAH',
    from: [300, 648],
    to: [206, 693],
    label: [27, -47],
  },
  {
    id: 'n61',
    cid: '186',
    call: 'N61CF',
    type: 'C210/G',
    altitude: '070',
    speed: 152,
    code: '2456',
    filedRoute: 'KMLU./.V18.MHZ..KJAN',
    destination: 'KJAN',
    from: [101, 578],
    to: [155, 578],
    label: [-65, 34],
  },
  {
    id: 'skw',
    cid: '693',
    call: 'SKW381',
    type: 'E75L/L',
    altitude: '150',
    speed: 330,
    code: '3601',
    filedRoute: 'KLIT./.MEI.V18..MHZ..MCB..KHOU',
    destination: 'KHOU',
    from: [827, 597],
    to: [769, 587],
    label: [-67, 42],
    flag: 'A',
  },
  {
    id: 'n73',
    cid: '402',
    call: 'N73PW',
    type: 'PA46/G',
    altitude: '120',
    speed: 240,
    code: '1604',
    filedRoute: 'KHOU./.MCB.V9..MHZ..SQS..KKCI',
    destination: 'KKCI',
    from: [509, 825],
    to: [510, 762],
    label: [-70, -32],
  },
  {
    id: 'fft',
    cid: '851',
    call: 'FFT782',
    type: 'A320/L',
    altitude: '170',
    speed: 370,
    code: '6134',
    filedRoute: 'KLIT./.IGB.J52.SQS..GLH..KABQ',
    destination: 'KABQ',
    from: [780, 285],
    to: [701, 290],
    label: [-66, -37],
  },
]
export const departure: Track = {
  id: 'n573',
  cid: '573',
  call: 'N573MD',
  type: 'C414/G',
  altitude: '100',
  speed: 215,
  code: '3215',
  filedRoute: 'KJAN./.MHZ.V245.IGB..KCBM',
  destination: 'KCBM',
  from: [511, 586],
  to: [559, 538],
  label: [23, 35],
}

export const timing = {
  scanMs: 3000,
  durationMs: 180000,
  departureMs: 60000,
  moaLookaheadMs: 15000,
  handoffEarliestMs: 135000,
  departurePathMs: 90000,
}
export const pvdProjection = {
  clipsSector67: true,
  initialNm: 36,
  thresholdNm: 20,
  closingNmPerScan: 1.6,
  stopNm: 4,
}
export const h40Boundary = { from: [146, 604] as Point, to: [216, 708] as Point, triggerUnits: 28 }
export const meridianWest: readonly Point[] = [
  [548, 334],
  [882, 325],
  [876, 381],
  [884, 434],
  [899, 482],
  [802, 544],
  [765, 542],
  [722, 551],
  [561, 532],
  [553, 481],
  [548, 459],
  [554, 426],
  [546, 405],
]
export const rerouteFixes = {
  SQS: [472, 308],
  IGB: [861, 294],
  // Illustrative terminal position northeast of IGB.
  KCBM: [877, 268],
} as const
export const reroute = {
  proposed: 'MHZ..SQS..IGB..KCBM',
  finalized: 'KJAN./.MHZ..SQS..IGB..KCBM',
  amendment: 'KJAN./.[MHZ..SQS..IGB]..KCBM',
  // Match the pace of the nearby DAL452 track on the scope.
  unitsPerScan: 1.75,
}
