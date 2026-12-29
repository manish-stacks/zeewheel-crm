export interface InspectionPointDef {
  num: number;
  section: string;
  point: string;
  criteria: string;
}

export const INSPECTION_SECTIONS = [
  '1. Document & VIN Verification (Items 1–10)',
  '2. Exterior Bodywork & Frame Structure (Items 11–30)',
  '3. Engine Bay & Mechanicals (Items 31–48)',
  '4. Undercarriage & Suspension (Items 49–62)',
  '5. Tyres & Wheels (Items 63–70)',
  '6. Interior Electricals, Controls & Cabin (Items 71–88)',
  '7. Road Test Performance & Diagnostics (Items 89–100)',
] as const;

export const INSPECTION_100_POINTS: InspectionPointDef[] = [
  // 1. Document & VIN Verification (Items 1–10)
  { num: 1, section: INSPECTION_SECTIONS[0], point: 'RC vs. Vehicle Match', criteria: 'Registration number, engine number, and chassis number match physical vehicle.' },
  { num: 2, section: INSPECTION_SECTIONS[0], point: 'VIN Plate Integrity', criteria: 'Chassis/VIN plate shows no signs of tampering, re-stamping, or welding.' },
  { num: 3, section: INSPECTION_SECTIONS[0], point: 'Manufacturing Year/Month', criteria: 'VIN code digits match stated manufacturing year and month.' },
  { num: 4, section: INSPECTION_SECTIONS[0], point: 'Ownership Details', criteria: 'Ownership sequence (1st, 2nd, 3rd) matches official registration portal/Vahan record.' },
  { num: 5, section: INSPECTION_SECTIONS[0], point: 'Insurance Policy Status', criteria: 'Valid active policy (Comprehensive/Third Party); check claim history (NCB).' },
  { num: 6, section: INSPECTION_SECTIONS[0], point: 'Hypothecation Status', criteria: 'Check if finance/bank HP is active or if NOC is cleared.' },
  { num: 7, section: INSPECTION_SECTIONS[0], point: 'Service Record Verification', criteria: 'Logbook history matches claimed odometer mileage intervals.' },
  { num: 8, section: INSPECTION_SECTIONS[0], point: 'PUC Certificate', criteria: 'Valid Pollution Under Control certificate and emission record.' },
  { num: 9, section: INSPECTION_SECTIONS[0], point: 'Road Tax Status', criteria: 'Lifetime or valid commercial road tax receipts verified.' },
  { num: 10, section: INSPECTION_SECTIONS[0], point: 'Duplicate Key Presence', criteria: 'Primary key and spare original key available with working remotes.' },

  // 2. Exterior Bodywork & Frame Structure (Items 11–30)
  { num: 11, section: INSPECTION_SECTIONS[1], point: 'Front Bumper Alignment', criteria: 'Gaps, alignment, and secure mounting.' },
  { num: 12, section: INSPECTION_SECTIONS[1], point: 'Bonnet/Hood Alignment', criteria: 'Panel gaps uniform on left and right sides.' },
  { num: 13, section: INSPECTION_SECTIONS[1], point: 'Front Apron & Strut Towers', criteria: 'Inspect inner engine bay aprons for structural welding, bends, or repair marks.' },
  { num: 14, section: INSPECTION_SECTIONS[1], point: 'Radiator Support Core', criteria: 'Check front cross-member for straightening or non-factory welds.' },
  { num: 15, section: INSPECTION_SECTIONS[1], point: 'Left Front Fender', criteria: 'Paint depth, scratch/dent condition, bolt head wear (indicates replacement).' },
  { num: 16, section: INSPECTION_SECTIONS[1], point: 'Right Front Fender', criteria: 'Paint depth, scratch/dent condition, bolt head wear.' },
  { num: 17, section: INSPECTION_SECTIONS[1], point: 'Left Front Door', criteria: 'Fitment, seal condition, hinge alignment, window movement.' },
  { num: 18, section: INSPECTION_SECTIONS[1], point: 'Right Front Door', criteria: 'Fitment, seal condition, hinge alignment, window movement.' },
  { num: 19, section: INSPECTION_SECTIONS[1], point: 'Left Rear Door', criteria: 'Fitment, seal condition, hinge alignment, window movement.' },
  { num: 20, section: INSPECTION_SECTIONS[1], point: 'Right Rear Door', criteria: 'Fitment, seal condition, hinge alignment, window movement.' },
  { num: 21, section: INSPECTION_SECTIONS[1], point: 'Left/Right Rocker Panels', criteria: 'Underside damage, rust, or denting along sills.' },
  { num: 22, section: INSPECTION_SECTIONS[1], point: 'A-Pillar Structural Integrity', criteria: 'Inspect rubber seals along frame; check for accident repairs/filler.' },
  { num: 23, section: INSPECTION_SECTIONS[1], point: 'B-Pillar Structural Integrity', criteria: 'Inspect center door pillars for structural spot welds.' },
  { num: 24, section: INSPECTION_SECTIONS[1], point: 'C-Pillar Structural Integrity', criteria: 'Inspect rear quarter pillars for original spot welds and uniform paint.' },
  { num: 25, section: INSPECTION_SECTIONS[1], point: 'Roof Condition', criteria: 'Denting, hail damage, repainting, or sunroof surround condition.' },
  { num: 26, section: INSPECTION_SECTIONS[1], point: 'Boot Lid / Tailgate', criteria: 'Latch operation, alignment, and inner seal alignment.' },
  { num: 27, section: INSPECTION_SECTIONS[1], point: 'Spare Tyre Well', criteria: 'Check under boot floor for crumple marks, rusting, or water accumulation.' },
  { num: 28, section: INSPECTION_SECTIONS[1], point: 'Rear Bumper Alignment', criteria: 'Mounting pins, gaps, and sensor fitment.' },
  { num: 29, section: INSPECTION_SECTIONS[1], point: 'Paint Consistency', criteria: 'Paint gauge meter test or visual shade match across panels.' },
  { num: 30, section: INSPECTION_SECTIONS[1], point: 'Weatherstrip Seals', criteria: 'Condition of rubber weatherproofing across all doors and boot.' },

  // 3. Engine Bay & Mechanicals (Items 31–48)
  { num: 31, section: INSPECTION_SECTIONS[2], point: 'Engine Oil Level & Quality', criteria: 'Level, viscosity, and freedom from dark sludgy deposits or water contamination.' },
  { num: 32, section: INSPECTION_SECTIONS[2], point: 'Oil Cap Inspection', criteria: 'Underside free from milky white froth (indicates head gasket leak).' },
  { num: 33, section: INSPECTION_SECTIONS[2], point: 'Coolant Level & Condition', criteria: 'Fluid clarity; check expansion tank for rust, oil emulsion, or leaks.' },
  { num: 34, section: INSPECTION_SECTIONS[2], point: 'Brake Fluid', criteria: 'Reservoir level, cap seal, and fluid color.' },
  { num: 35, section: INSPECTION_SECTIONS[2], point: 'Power Steering Fluid', criteria: 'Level and condition (if hydraulic setup).' },
  { num: 36, section: INSPECTION_SECTIONS[2], point: 'Engine Head & Valve Cover', criteria: 'Check for active oil seepage around head gasket.' },
  { num: 37, section: INSPECTION_SECTIONS[2], point: 'Turbocharger (if equipped)', criteria: 'Intercooler hose integrity; check housing for oil leakage.' },
  { num: 38, section: INSPECTION_SECTIONS[2], point: 'Engine Mountings', criteria: 'Check rubber bushes for cracking, sagging, or excessive engine vibration.' },
  { num: 39, section: INSPECTION_SECTIONS[2], point: 'Drive Belts', criteria: 'Serpentine/accessory belt wear, fraying, or squealing noises.' },
  { num: 40, section: INSPECTION_SECTIONS[2], point: 'Radiator & Hoses', criteria: 'Hose flexibility, fan operation, and radiator fin condition.' },
  { num: 41, section: INSPECTION_SECTIONS[2], point: 'Battery Condition', criteria: 'Terminal corrosion, age, casing expansion, and load test voltage.' },
  { num: 42, section: INSPECTION_SECTIONS[2], point: 'Wiring Harness', criteria: 'Check for spliced wires, aftermarket accessories, or rat damage.' },
  { num: 43, section: INSPECTION_SECTIONS[2], point: 'Exhaust Manifold', criteria: 'Inspection for soot marks indicating exhaust leaks.' },
  { num: 44, section: INSPECTION_SECTIONS[2], point: 'Fuel Line Integrity', criteria: 'Inspect hoses around fuel rail for leaks or cracking.' },
  { num: 45, section: INSPECTION_SECTIONS[2], point: 'Windshield Washer Fluid', criteria: 'Reservoir integrity and pump motor operation.' },
  { num: 46, section: INSPECTION_SECTIONS[2], point: 'Cold Start Test', criteria: 'Smooth crank, idle RPM stability, and starter motor engagement speed.' },
  { num: 47, section: INSPECTION_SECTIONS[2], point: 'Engine Noise at Idle', criteria: 'Absence of metallic knocking, tappet sound, or timing chain rattle.' },
  { num: 48, section: INSPECTION_SECTIONS[2], point: 'Exhaust Smoke Analysis', criteria: 'Check idle and rev smoke (White = Coolant, Blue = Oil burn, Black = Fuel).' },

  // 4. Undercarriage & Suspension (Items 49–62)
  { num: 49, section: INSPECTION_SECTIONS[3], point: 'Underbody Frame Rails', criteria: 'Main frame rails free from scrapes, frame pulling marks, or straightening welds.' },
  { num: 50, section: INSPECTION_SECTIONS[3], point: 'Front Shock Absorbers', criteria: 'Check for oil fluid weeping or worn rubber buffers.' },
  { num: 51, section: INSPECTION_SECTIONS[3], point: 'Rear Shock Absorbers', criteria: 'Bushing condition, mounting bolts, and shock oil leaks.' },
  { num: 52, section: INSPECTION_SECTIONS[3], point: 'Front Suspension Arms', criteria: 'Lower control arm bushing wear, ball joint boot tearing.' },
  { num: 53, section: INSPECTION_SECTIONS[3], point: 'Tie Rod Ends & Steering Rack', criteria: 'Boot integrity, play in steering linkage, rack oil leaks.' },
  { num: 54, section: INSPECTION_SECTIONS[3], point: 'Front Sway Bar / Links', criteria: 'Link bush wear and play.' },
  { num: 55, section: INSPECTION_SECTIONS[3], point: 'Front Brake Disc Rotors', criteria: 'Surface wear, deep scoring, or lip thickness.' },
  { num: 56, section: INSPECTION_SECTIONS[3], point: 'Front Brake Pads', criteria: 'Remaining pad thickness (>4mm recommended).' },
  { num: 57, section: INSPECTION_SECTIONS[3], point: 'Rear Brake Drums/Discs', criteria: 'Wear level, handbrake cable tension.' },
  { num: 58, section: INSPECTION_SECTIONS[3], point: 'CV Joints & Drive Shafts', criteria: 'Rubber boots intact without grease leakage; no clicking on turns.' },
  { num: 59, section: INSPECTION_SECTIONS[3], point: 'Gearbox Casing', criteria: 'External housing check for gear oil leaks.' },
  { num: 60, section: INSPECTION_SECTIONS[3], point: 'Exhaust Pipe & Muffler', criteria: 'Rusting, holes, mounting rubber hangers, catalytic converter housing.' },
  { num: 61, section: INSPECTION_SECTIONS[3], point: 'Fuel Tank & Lines', criteria: 'Underside tank protection guard, hose condition, rust.' },
  { num: 62, section: INSPECTION_SECTIONS[3], point: 'Floor Pan Protection', criteria: 'Check anti-rust coating or rust spots under cabin floor.' },

  // 5. Tyres & Wheels (Items 63–70)
  { num: 63, section: INSPECTION_SECTIONS[4], point: 'Front Left Tyre', criteria: 'Tread depth (in mm), even shoulder wear, manufacturing date code (DOT).' },
  { num: 64, section: INSPECTION_SECTIONS[4], point: 'Front Right Tyre', criteria: 'Tread depth, even shoulder wear, DOT manufacturing date.' },
  { num: 65, section: INSPECTION_SECTIONS[4], point: 'Rear Left Tyre', criteria: 'Tread depth, even shoulder wear, DOT manufacturing date.' },
  { num: 66, section: INSPECTION_SECTIONS[4], point: 'Rear Right Tyre', criteria: 'Tread depth, even shoulder wear, DOT manufacturing date.' },
  { num: 67, section: INSPECTION_SECTIONS[4], point: 'Spare Tyre', criteria: 'Air pressure, tread depth, and rim condition.' },
  { num: 68, section: INSPECTION_SECTIONS[4], point: 'Wheel Rims / Alloys', criteria: 'Cracks, bend marks, or heavy curb rash on edges.' },
  { num: 69, section: INSPECTION_SECTIONS[4], point: 'Wheel Lug Nuts', criteria: 'All lug nuts present, tight, and undamaged.' },
  { num: 70, section: INSPECTION_SECTIONS[4], point: 'Jack & Tool Kit', criteria: 'Factory jack, spanner, and tow hook present in boot.' },

  // 6. Interior Electricals, Controls & Cabin (Items 71–88)
  { num: 71, section: INSPECTION_SECTIONS[5], point: 'Dashboard & Console', criteria: 'Cracks, panel fitment, airbag cover integrity.' },
  { num: 72, section: INSPECTION_SECTIONS[5], point: 'Steering Wheel Wear', criteria: 'Texture wear matches claimed odometer reading; horn pad check.' },
  { num: 73, section: INSPECTION_SECTIONS[5], point: 'Steering Column Adjustment', criteria: 'Tilt/telescopic locking mechanism operation.' },
  { num: 74, section: INSPECTION_SECTIONS[5], point: 'Instrument Cluster Gauge', criteria: 'All warning lights functional (CEL, ABS, Airbag illuminate & extinguish).' },
  { num: 75, section: INSPECTION_SECTIONS[5], point: 'Odometer Inspection', criteria: 'No display flickering, error indicators, or digital tampering marks.' },
  { num: 76, section: INSPECTION_SECTIONS[5], point: 'AC Compressor & Cooling', criteria: 'Temperature drop performance, blower fan speed levels.' },
  { num: 77, section: INSPECTION_SECTIONS[5], point: 'Heater & Thermostat', criteria: 'Cabin heater temperature output.' },
  { num: 78, section: INSPECTION_SECTIONS[5], point: 'Air Vents & Direction', criteria: 'Flap operation and louvre adjustment.' },
  { num: 79, section: INSPECTION_SECTIONS[5], point: 'Infotainment / Touchscreen', criteria: 'Display touch sensitivity, Bluetooth connection, speakers, steering controls.' },
  { num: 80, section: INSPECTION_SECTIONS[5], point: 'Reverse Camera & Sensors', criteria: 'Display clarity, grid lines, and audio parking alerts.' },
  { num: 81, section: INSPECTION_SECTIONS[5], point: 'Power Windows (All 4)', criteria: 'Roll up/down speed, auto up/down function, master switch lock.' },
  { num: 82, section: INSPECTION_SECTIONS[5], point: 'ORVM Adjustment', criteria: 'Electric mirror adjustment, folding motor operation, mirror glass integrity.' },
  { num: 83, section: INSPECTION_SECTIONS[5], point: 'Central Locking & Remote', criteria: 'All door latches lock/unlock smoothly.' },
  { num: 84, section: INSPECTION_SECTIONS[5], point: 'Front Seats Condition', criteria: 'Cushion firmness, track sliding, recline adjustments, upholstery condition.' },
  { num: 85, section: INSPECTION_SECTIONS[5], point: 'Rear Seats Condition', criteria: 'Seat upholstery, folding mechanism, ISOFIX points.' },
  { num: 86, section: INSPECTION_SECTIONS[5], point: 'Seatbelts', criteria: 'Retractor lock action on sudden pull, webbing condition, belt tensioners.' },
  { num: 87, section: INSPECTION_SECTIONS[5], point: 'Cabin Lighting', criteria: 'Dome lights, boot light, glovebox light.' },
  { num: 88, section: INSPECTION_SECTIONS[5], point: 'Carpet & Floor Check', criteria: 'Moisture test under floor mats (indicates clogged AC drain or flood damage).' },

  // 7. Road Test Performance & Diagnostics (Items 89–100)
  { num: 89, section: INSPECTION_SECTIONS[6], point: 'OBD-II Diagnostics Check', criteria: 'Scan ECU memory for active fault codes, pending fault codes, monitor status.' },
  { num: 90, section: INSPECTION_SECTIONS[6], point: 'Engine Power & Acceleration', criteria: 'Smooth throttle response, no hesitation under heavy load.' },
  { num: 91, section: INSPECTION_SECTIONS[6], point: 'Clutch Operation (Manual)', criteria: 'Bite point position, no slippage under acceleration, smooth pedal weight.' },
  { num: 92, section: INSPECTION_SECTIONS[6], point: 'Gear Shift Smoothness', criteria: 'Precise gear engagement; no grinding, hesitation, or jerk in automatic shifts.' },
  { num: 93, section: INSPECTION_SECTIONS[6], point: 'Steering Tracking', criteria: 'Car holds a straight line on level road without pulling left or right.' },
  { num: 94, section: INSPECTION_SECTIONS[6], point: 'Steering Vibration', criteria: 'No high-speed steering wheel wobble (indicates wheel imbalance/warped rotors).' },
  { num: 95, section: INSPECTION_SECTIONS[6], point: 'Brake Performance', criteria: 'Straight-line braking performance; ABS kick-in test; no pedal pulsation.' },
  { num: 96, section: INSPECTION_SECTIONS[6], point: 'Handbrake Function', criteria: 'Holds vehicle firmly on an incline.' },
  { num: 97, section: INSPECTION_SECTIONS[6], point: 'Suspension Noise Test', criteria: 'No thumping, squeaking, or rattling noises over bumps/rough roads.' },
  { num: 98, section: INSPECTION_SECTIONS[6], point: 'Turning Radius Noise Test', criteria: 'Drive full-lock left/right turns to verify CV joint quietness.' },
  { num: 99, section: INSPECTION_SECTIONS[6], point: 'Cruise Control System', criteria: 'Speed set, resume, and cancel operation (if equipped).' },
  { num: 100, section: INSPECTION_SECTIONS[6], point: 'Post-Drive Engine Check', criteria: 'No active fluid leaks, burning smells, or overheating on gauge post-test.' },
];

export function computeGrade(passedCount: number): 'A' | 'B' | 'C' | 'D' {
  if (passedCount >= 90) return 'A';
  if (passedCount >= 75) return 'B';
  if (passedCount >= 60) return 'C';
  return 'D';
}

export function gradeToOverallRating(grade: string): string {
  switch (grade) {
    case 'A': return 'excellent';
    case 'B': return 'good';
    case 'C': return 'average';
    default: return 'poor';
  }
}
