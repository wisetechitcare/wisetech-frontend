import type { CardDef, FieldDef, Option } from './types';

const ACRONYMS = ['RCC', 'PT', 'PEB', 'MLCP', 'IGBC', 'LEED', 'GRIHA', 'ECBC', 'EDGE', 'ELV', 'STP', 'WTP', 'BMS', 'AHU', 'DG', 'OHT', 'LMR', 'PNG', 'HVAC', 'SWV', 'HT', 'LT'];

const titleOf = (code: string) =>
  code.split('_').map((word, i) => {
    if (ACRONYMS.includes(word)) return word;
    const lower = word.toLowerCase();
    return i === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
  }).join(' ');

const options = (codes: string[], labels: Record<string, string> = {}): Option[] =>
  codes.map((value) => ({ value, label: labels[value] ?? titleOf(value) }));

const num = (key: string, label: string, unit?: string, extra: Partial<FieldDef> = {}): FieldDef => ({ key, label, type: 'number', unit, ...extra });
const whole = (key: string, label: string, unit?: string, extra: Partial<FieldDef> = {}) => num(key, label, unit, { integer: true, ...extra });
const level = (key: string, label: string): FieldDef => ({ key, label, type: 'text', level: true });
const text = (key: string, label: string, extra: Partial<FieldDef> = {}): FieldDef => ({ key, label, type: 'text', ...extra });
const select = (key: string, label: string, list: Option[], extra: Partial<FieldDef> = {}): FieldDef => ({ key, label, type: 'select', options: list, ...extra });
const date = (key: string, label: string): FieldDef => ({ key, label, type: 'date' });
const bool = (key: string, label: string): FieldDef => ({ key, label, type: 'bool' });
const notes: FieldDef = { key: 'notes', label: 'Notes', type: 'notes' };
const kind = (list: Option[], label = 'Type') => select('kind', label, list, { required: true });
const count = whole('count', 'Count', undefined, { required: true, min: 1 });

export const FLOOR_KINDS = options(['BASEMENT', 'GROUND', 'STILT', 'PODIUM', 'AMENITY', 'TYPICAL', 'REFUGE', 'SERVICE', 'TERRACE', 'OHT', 'LMR'], { LMR: 'Lift machine room', OHT: 'Overhead tank' });
const SHAFT_KINDS = options(['ELECTRICAL', 'ELV', 'PLUMBING_SWV', 'PRESSURIZATION', 'SMOKE_EXHAUST', 'HVAC', 'GARBAGE_CHUTE', 'OTHER'], { PLUMBING_SWV: 'Plumbing (SWV)', PRESSURIZATION: 'Pressurisation' });
const ROOM_KINDS = options(['SUBSTATION', 'TRANSFORMER', 'DG_YARD', 'FIRE_PUMP_ROOM', 'DOMESTIC_PUMP_ROOM', 'CHILLER_PLANT', 'AHU_ROOM', 'STP', 'WTP', 'BMS_ROOM', 'SERVER_ROOM', 'OTHER']);
const LIFT_KINDS = options(['PASSENGER', 'SERVICE', 'GOODS', 'FIRE', 'CAR', 'STRETCHER', 'ESCALATOR', 'TRAVELATOR']);
const UTILITY_KINDS = options(['ELECTRICITY_HT', 'ELECTRICITY_LT', 'WATER', 'SEWER', 'STORM', 'PNG'], { ELECTRICITY_HT: 'Electricity (HT)', ELECTRICITY_LT: 'Electricity (LT)', STORM: 'Storm water', PNG: 'Piped gas (PNG)' });
const CAPACITY_UNITS: Option[] = ['kVA', 'kW', 'TR', 'KLD'].map((v) => ({ value: v, label: v }));
const APPROVAL_KINDS = ['Building plan', 'Fire NOC', 'Environment clearance', 'Height clearance', 'Occupancy certificate'];

export const CARDS: CardDef[] = [
  {
    section: 'plotArea', title: 'Plot & area', lists: [],
    groups: [{
      path: [], fields: [
        num('plotArea', 'Plot area', 'area', { positive: true }),
        num('builtUpArea', 'Built-up area', 'area'),
        num('carpetArea', 'Carpet area', 'area'),
        num('saleableArea', 'Saleable area', 'area'),
        num('fsiArea', 'FSI area', 'area'),
        num('landscapeArea', 'Landscape area', 'area'),
        num('openArea', 'Open area', 'area'),
        num('groundCoveragePercent', 'Ground coverage', '%', { max: 100 }),
        num('roadWidthM', 'Road width', 'm', { positive: true }),
        num('naturalGroundLevelM', 'Natural ground level', 'm', { signed: true }),
        num('finishedGroundLevelM', 'Finished ground level', 'm', { signed: true }),
        num('plinthLevelM', 'Plinth level', 'm', { signed: true }),
        select('soilType', 'Soil', options(['CLAY', 'SILT', 'SAND', 'GRAVEL', 'MURRUM', 'BLACK_COTTON', 'SOFT_ROCK', 'HARD_ROCK', 'FILLED_UP', 'MIXED'])),
        num('waterTableDepthM', 'Water table depth', 'm'),
      ],
    }],
  },
  {
    section: 'structure', title: 'Building & floors',
    groups: [{
      path: [], fields: [
        select('buildingTypology', 'Typology', options(['RESIDENTIAL', 'COMMERCIAL_OFFICE', 'RETAIL', 'MIXED_USE', 'HOSPITALITY', 'HEALTHCARE', 'EDUCATIONAL', 'INSTITUTIONAL', 'INDUSTRIAL', 'WAREHOUSE', 'DATA_CENTRE', 'OTHER'])),
        select('slabSystem', 'Slab system', options(['RCC', 'PT', 'FLAT', 'WAFFLE', 'PRECAST', 'PEB'])),
        whole('typicalSlabThicknessMm', 'Typical slab thickness', 'mm', { positive: true }),
        whole('transferSlabThicknessMm', 'Transfer slab thickness', 'mm', { positive: true }),
        whole('sunkenSlabDepthMm', 'Sunken slab depth', 'mm', { positive: true }),
        num('beamClearSoffitHeightM', 'Beam clear soffit height', 'm', { positive: true }),
        num('floorToFloorHeightM', 'Floor to floor height', 'm', { positive: true }),
        num('buildingHeightM', 'Building height', 'm', { positive: true }),
      ],
    }],
    lists: [{
      path: ['floors'], title: 'Floors', itemName: 'floor',
      fields: [
        kind(FLOOR_KINDS), count, level('level_from', 'From level'), level('level_to', 'To level'),
        num('floor_to_floor_height_m', 'Floor to floor height', 'm'), num('slab_thickness_mm', 'Slab thickness', 'mm'),
        num('area', 'Area per floor', 'area'), notes,
      ],
    }],
  },
  {
    section: 'parking', title: 'Parking',
    groups: [
      {
        path: [], fields: [
          { key: 'parkingTypes', label: 'Parking types', type: 'multi', options: options(['OPEN', 'STILT', 'BASEMENT', 'PODIUM', 'MLCP', 'STACK', 'PUZZLE']) },
          whole('carParkingSlots', 'Car parking', 'slots'),
          whole('twoWheelerSlots', 'Two-wheeler parking', 'slots'),
          whole('visitorSlots', 'Visitor parking', 'slots'),
          whole('accessibleSlots', 'Accessible parking', 'slots'),
          whole('fireTenderBays', 'Fire tender bays', 'bays'),
          whole('evChargingBays', 'EV charging bays', 'bays'),
          whole('rampCount', 'Ramps', 'nos'),
          num('rampSlopePercent', 'Ramp slope', '%', { max: 100 }),
          num('rampHeadroomM', 'Ramp headroom', 'm', { positive: true }),
        ],
      },
      {
        path: ['basementServices', 'ventilation'], title: 'Basement ventilation', fields: [
          select('kind', 'Ventilation', options(['NATURAL', 'DUCTED', 'JET_FAN', 'HYBRID'])),
          num('air_changes_per_hour', 'Air changes', 'per hour'),
          whole('jet_fan_count', 'Jet fans', 'nos'),
          bool('co_sensors', 'CO sensors'),
          notes,
        ],
      },
    ],
    lists: [{
      path: ['basementServices', 'sump_pits'], title: 'Sump pits', itemName: 'sump pit',
      fields: [
        level('level', 'Level'), num('size_l_m', 'Length', 'm'), num('size_w_m', 'Width', 'm'),
        num('depth_m', 'Depth', 'm'), whole('pump_count', 'Pumps', 'nos'), notes,
      ],
    }],
  },
  {
    section: 'services', title: 'Shafts & service rooms', groups: [],
    lists: [
      {
        path: ['shafts'], title: 'Shafts', itemName: 'shaft',
        fields: [
          kind(SHAFT_KINDS), count, num('width_mm', 'Width', 'mm'), num('depth_mm', 'Depth', 'mm'),
          level('from_level', 'From level'), level('to_level', 'To level'), notes,
        ],
      },
      {
        path: ['serviceRooms'], title: 'Service rooms', itemName: 'service room',
        fields: [
          kind(ROOM_KINDS, 'Room'), whole('count', 'Count'), level('level', 'Level'), num('area', 'Area', 'area'),
          num('capacity', 'Capacity'), select('capacity_unit', 'Capacity unit', CAPACITY_UNITS), notes,
        ],
      },
    ],
  },
  {
    section: 'waterDrainage', title: 'Water & drainage',
    groups: [
      {
        path: [], title: 'Underground tanks', fields: [
          num('ugtDomesticKl', 'Domestic (UGT)', 'kL'), num('ugtFlushingKl', 'Flushing (UGT)', 'kL'),
          num('ugtFireKl', 'Fire (UGT)', 'kL'), num('ugtRawWaterKl', 'Raw water (UGT)', 'kL'),
        ],
      },
      {
        path: [], title: 'Overhead tanks', fields: [
          num('ohtDomesticKl', 'Domestic (OHT)', 'kL'), num('ohtFlushingKl', 'Flushing (OHT)', 'kL'), num('ohtFireKl', 'Fire (OHT)', 'kL'),
        ],
      },
      {
        path: ['drainage'], title: 'Drainage', fields: [
          num('storm_invert_level_m', 'Storm invert level', 'm', { signed: true }),
          num('sewer_invert_level_m', 'Sewer invert level', 'm', { signed: true }),
          notes,
        ],
      },
    ],
    lists: [{
      path: ['drainage', 'rwh_pits'], title: 'Rainwater harvesting pits', itemName: 'pit',
      fields: [whole('count', 'Count'), num('diameter_m', 'Diameter', 'm'), num('depth_m', 'Depth', 'm'), notes],
    }],
  },
  {
    section: 'envelopeOccupancy', title: 'Envelope & occupancy', lists: [],
    groups: [
      { path: [], fields: [whole('unitCount', 'Units', 'nos'), whole('peakOccupancy', 'Peak occupancy', 'people')] },
      {
        path: ['operatingSchedule'], title: 'Operating schedule', fields: [
          whole('days_per_week', 'Days a week', 'days', { min: 1, max: 7 }), num('hours_per_day', 'Hours a day', 'h', { max: 24 }),
          whole('shifts', 'Shifts', 'nos'), bool('is_24x7', 'Runs 24×7'), notes,
        ],
      },
      { path: ['envelope'], title: 'Facade', fields: [text('facade_system', 'Facade system'), notes] },
      {
        path: ['envelope', 'wall'], title: 'Wall', fields: [
          text('material', 'Wall material'), num('thickness_mm', 'Wall thickness', 'mm'), num('u_value', 'Wall U-value', 'W/m²K'),
        ],
      },
      {
        path: ['envelope', 'glazing'], title: 'Glazing', fields: [
          text('type', 'Glazing type'), num('u_value', 'Glazing U-value', 'W/m²K'), num('shgc', 'SHGC'),
          num('vlt', 'Visible light transmission'), num('window_wall_ratio_percent', 'Window to wall ratio', '%', { max: 100 }),
        ],
      },
      {
        path: ['envelope', 'roof'], title: 'Roof', fields: [
          text('insulation', 'Roof insulation'), num('thickness_mm', 'Roof thickness', 'mm'), num('u_value', 'Roof U-value', 'W/m²K'),
        ],
      },
    ],
  },
  {
    section: 'lifts', title: 'Lifts', groups: [],
    lists: [{
      path: ['lifts'], title: 'Lifts and escalators', itemName: 'lift',
      fields: [
        kind(LIFT_KINDS), count, num('capacity_kg', 'Capacity', 'kg'), whole('capacity_persons', 'Capacity', 'persons'),
        num('speed_mps', 'Speed', 'm/s'), whole('stops', 'Stops', 'nos'), notes,
      ],
    }],
  },
  {
    section: 'regulatory', title: 'Approvals & utilities',
    groups: [
      {
        path: [], title: 'Green rating', fields: [
          select('greenRatingSystem', 'Rating system', options(['IGBC', 'LEED', 'GRIHA', 'ECBC', 'EDGE'])),
          text('greenRatingTarget', 'Rating target', { max: 50 }),
        ],
      },
      {
        path: [], title: 'Sanctioned loads', fields: [
          num('htSanctionedLoadKva', 'HT sanctioned load', 'kVA'), num('ltSanctionedLoadKva', 'LT sanctioned load', 'kVA'),
          num('waterSanctionKld', 'Water sanction', 'KLD'), num('sewerSanctionKld', 'Sewer sanction', 'KLD'),
          num('pngSanctionScmh', 'PNG sanction', 'SCMH'),
        ],
      },
    ],
    lists: [
      {
        path: ['authorityApprovals'], title: 'Authority approvals', itemName: 'approval',
        fields: [
          text('authority', 'Authority', { required: true }), text('approval_kind', 'Approval', { required: true, suggestions: APPROVAL_KINDS }),
          text('reference_no', 'Reference no.'), date('approved_on', 'Approved on'), notes,
        ],
      },
      {
        path: ['utilitySanctions'], title: 'Utility sanctions', itemName: 'sanction',
        fields: [
          select('utility', 'Utility', UTILITY_KINDS, { required: true }), text('authority', 'Authority'),
          text('reference_no', 'Reference no.'), date('sanctioned_on', 'Sanctioned on'), notes,
        ],
      },
    ],
  },
];
