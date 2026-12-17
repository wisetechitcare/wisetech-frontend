/**
 * The standard units offered by gifts and project specifications. Mirrored in the backend's
 * `src/constants/units.ts`; change both together.
 *
 * `code` is what a gift run stores (`gift_runs.size_unit`), `symbol` is what a specification item
 * stores. Never rename either one: saved records point at them. Add new units freely.
 */
export type UnitGroup =
    | 'Count'
    | 'Weight'
    | 'Volume'
    | 'Length'
    | 'Area'
    | 'Time'
    | 'Temperature'
    | 'Electrical'
    | 'Flow & HVAC'
    | 'Pressure & load'
    | 'Ratio';

export type StandardUnit = {
    code: string;
    name: string;
    symbol: string;
    group: UnitGroup;
    /** One gift IS one of these (Box); otherwise a gift holds a decimal amount (0.25 kg). */
    isCountable: boolean;
};

type Row = [code: string, name: string, symbol: string];

const ROWS: Record<UnitGroup, Row[]> = {
    Count: [['UNIT', 'Unit', 'unit'], ['NOS', 'Numbers', 'nos'], ['PCS', 'Pieces', 'pcs'], ['BOX', 'Box', 'box'],
        ['PACK', 'Pack', 'pack'], ['PACKET', 'Packet', 'packet'], ['CARTON', 'Carton', 'carton'], ['CASE', 'Case', 'case'],
        ['BAG', 'Bag', 'bag'], ['SACK', 'Sack', 'sack'], ['BOTTLE', 'Bottle', 'bottle'], ['CAN', 'Can', 'can'],
        ['JAR', 'Jar', 'jar'], ['ROLL', 'Roll', 'roll'], ['SHEET', 'Sheet', 'sheet'], ['BUNDLE', 'Bundle', 'bundle'],
        ['TRAY', 'Tray', 'tray'], ['PALLET', 'Pallet', 'pallet'], ['SET', 'Set', 'set'], ['KIT', 'Kit', 'kit'],
        ['HAMPER', 'Hamper', 'hamper'], ['PAIR', 'Pair', 'pair'], ['DOZEN', 'Dozen', 'dozen'], ['GROSS', 'Gross', 'gross'],
        ['REAM', 'Ream', 'ream'], ['PERSON', 'Persons', 'persons']],
    Weight: [['MG', 'Milligram', 'mg'], ['G', 'Gram', 'g'], ['KG', 'Kilogram', 'kg'], ['QUINTAL', 'Quintal', 'q'],
        ['TONNE', 'Tonne', 't'], ['OZ', 'Ounce', 'oz'], ['LB', 'Pound', 'lb']],
    Volume: [['ML', 'Millilitre', 'mL'], ['L', 'Litre', 'L'], ['KL', 'Kilolitre', 'kL'], ['CUM', 'Cubic metre', 'm³'],
        ['CFT', 'Cubic foot', 'cft'], ['GAL', 'Gallon (US)', 'gal']],
    Length: [['MM', 'Millimetre', 'mm'], ['CM', 'Centimetre', 'cm'], ['M', 'Metre', 'm'], ['KM', 'Kilometre', 'km'],
        ['IN', 'Inch', 'in'], ['FT', 'Foot', 'ft'], ['YD', 'Yard', 'yd'], ['MI', 'Mile', 'mi'],
        ['RM', 'Running metre', 'rm'], ['RFT', 'Running foot', 'rft']],
    Area: [['SQMM', 'Square millimetre', 'sq mm'], ['SQCM', 'Square centimetre', 'sq cm'], ['SQM', 'Square metre', 'sq m'],
        ['SQKM', 'Square kilometre', 'sq km'], ['SQIN', 'Square inch', 'sq in'], ['SQFT', 'Square foot', 'sq ft'],
        ['SQYD', 'Square yard', 'sq yd'], ['ACRE', 'Acre', 'acre'], ['HECTARE', 'Hectare', 'ha'],
        ['GUNTHA', 'Guntha', 'guntha']],
    Time: [['SEC', 'Second', 's'], ['MIN', 'Minute', 'min'], ['HR', 'Hour', 'hr'], ['DAY', 'Day', 'day'],
        ['WEEK', 'Week', 'week'], ['MONTH', 'Month', 'month'], ['YEAR', 'Year', 'year']],
    Temperature: [['DEGC', 'Degree Celsius', '°C'], ['DEGF', 'Degree Fahrenheit', '°F'], ['KELVIN', 'Kelvin', 'K']],
    Electrical: [['VOLT', 'Volt', 'V'], ['AMP', 'Ampere', 'A'], ['HZ', 'Hertz', 'Hz'], ['W', 'Watt', 'W'],
        ['KW', 'Kilowatt', 'kW'], ['MW', 'Megawatt', 'MW'], ['HP', 'Horsepower', 'HP'], ['VA', 'Volt-ampere', 'VA'],
        ['KVA', 'Kilovolt-ampere', 'kVA'], ['MVA', 'Megavolt-ampere', 'MVA'], ['WH', 'Watt-hour', 'Wh'],
        ['KWH', 'Kilowatt-hour', 'kWh'], ['AH', 'Ampere-hour', 'Ah'], ['LUX', 'Lux', 'lux'], ['LUMEN', 'Lumen', 'lm']],
    'Flow & HVAC': [['LPS', 'Litres per second', 'L/s'], ['LPM', 'Litres per minute', 'LPM'],
        ['CMH', 'Cubic metres per hour', 'CMH'], ['CFM', 'Cubic feet per minute', 'CFM'],
        ['KLD', 'Kilolitres per day', 'KLD'], ['MLD', 'Million litres per day', 'MLD'],
        ['TR', 'Tonne of refrigeration', 'TR'], ['BTUH', 'BTU per hour', 'BTU/h'], ['MPS', 'Metres per second', 'm/s']],
    'Pressure & load': [['PA', 'Pascal', 'Pa'], ['KPA', 'Kilopascal', 'kPa'], ['MPA', 'Megapascal', 'MPa'],
        ['BAR', 'Bar', 'bar'], ['PSI', 'Pound per square inch', 'psi'], ['KGCM2', 'Kilogram per sq cm', 'kg/cm²'],
        ['N', 'Newton', 'N'], ['KN', 'Kilonewton', 'kN'], ['KGM2', 'Kilogram per sq metre', 'kg/m²'],
        ['KNM2', 'Kilonewton per sq metre', 'kN/m²']],
    Ratio: [['PERCENT', 'Percent', '%']],
};

export const UNITS: StandardUnit[] = (Object.keys(ROWS) as UnitGroup[]).flatMap((group) =>
    ROWS[group].map(([code, name, symbol]) => ({ code, name, symbol, group, isCountable: group === 'Count' })),
);

/** The unit a gift run starts with. */
export const DEFAULT_UNIT_CODE = 'UNIT';

export const unitByCode = (code: string) => UNITS.find((u) => u.code === code);

export const isUnitSymbol = (symbol: string) => UNITS.some((u) => u.symbol === symbol);

/** A gift is counted, weighed, poured or cut to length; the other groups only describe specifications. */
export const GIFT_UNIT_GROUPS: UnitGroup[] = ['Count', 'Weight', 'Volume', 'Length'];
