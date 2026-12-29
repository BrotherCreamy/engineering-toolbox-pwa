'use strict';
/* Conversions: every unit in a quantity shown at once. Type in any field and the rest follow. Factors are to the SI unit. */

const UNITS = {
  Length: [['millimetre', 'mm', 1e-3], ['centimetre', 'cm', 1e-2], ['metre', 'm', 1], ['kilometre', 'km', 1e3], ['micrometre', 'µm', 1e-6], ['thou (mil)', 'thou', 2.54e-5], ['inch', 'in', 0.0254], ['foot', 'ft', 0.3048], ['yard', 'yd', 0.9144], ['mile', 'mi', 1609.344], ['nautical mile', 'nmi', 1852]],
  Area: [['square millimetre', 'mm²', 1e-6], ['square centimetre', 'cm²', 1e-4], ['square metre', 'm²', 1], ['hectare', 'ha', 1e4], ['square kilometre', 'km²', 1e6], ['square inch', 'in²', 6.4516e-4], ['square foot', 'ft²', 0.09290304], ['acre', 'ac', 4046.8564224]],
  Volume: [['cubic millimetre', 'mm³', 1e-9], ['millilitre (cm³)', 'mL', 1e-6], ['litre', 'L', 1e-3], ['cubic metre', 'm³', 1], ['cubic inch', 'in³', 1.6387064e-5], ['cubic foot', 'ft³', 0.028316846592], ['US fluid ounce', 'fl oz', 2.95735295625e-5], ['US gallon', 'US gal', 3.785411784e-3], ['imperial gallon', 'imp gal', 4.54609e-3]],
  Mass: [['milligram', 'mg', 1e-6], ['gram', 'g', 1e-3], ['kilogram', 'kg', 1], ['tonne', 't', 1e3], ['ounce', 'oz', 0.028349523125], ['pound', 'lb', 0.45359237], ['short ton (US)', 'ton', 907.18474], ['long ton (UK)', 'LT', 1016.0469088]],
  Force: [['newton', 'N', 1], ['kilonewton', 'kN', 1e3], ['meganewton', 'MN', 1e6], ['kilogram-force', 'kgf', 9.80665], ['pound-force', 'lbf', 4.4482216152605], ['kip', 'kip', 4448.2216152605]],
  Pressure: [['pascal', 'Pa', 1], ['kilopascal', 'kPa', 1e3], ['megapascal (N/mm²)', 'MPa', 1e6], ['gigapascal', 'GPa', 1e9], ['bar', 'bar', 1e5], ['millibar', 'mbar', 100], ['psi', 'psi', 6894.757293168], ['ksi', 'ksi', 6894757.293168], ['atmosphere', 'atm', 101325], ['mm of mercury', 'mmHg', 133.322387415], ['metre of water', 'mH₂O', 9806.65], ['inch of water', 'inH₂O', 249.08891]],
  Torque: [['newton metre', 'N·m', 1], ['newton millimetre', 'N·mm', 1e-3], ['kilonewton metre', 'kN·m', 1e3], ['kilogram-force metre', 'kgf·m', 9.80665], ['pound-force foot', 'lbf·ft', 1.3558179483314], ['pound-force inch', 'lbf·in', 0.1129848290276], ['ounce-force inch', 'ozf·in', 0.00706155181422]],
  Energy: [['joule', 'J', 1], ['kilojoule', 'kJ', 1e3], ['megajoule', 'MJ', 1e6], ['watt hour', 'Wh', 3600], ['kilowatt hour', 'kWh', 3.6e6], ['calorie', 'cal', 4.184], ['kilocalorie', 'kcal', 4184], ['BTU', 'BTU', 1055.05585262], ['foot pound-force', 'ft·lbf', 1.3558179483314]],
  Power: [['watt', 'W', 1], ['kilowatt', 'kW', 1e3], ['megawatt', 'MW', 1e6], ['horsepower (mechanical)', 'hp', 745.69987158227], ['horsepower (metric)', 'PS', 735.49875], ['BTU per hour', 'BTU/h', 0.29307107017], ['ton of refrigeration', 'TR', 3516.8528421]],
  Speed: [['metre per second', 'm/s', 1], ['millimetre per second', 'mm/s', 1e-3], ['metre per minute', 'm/min', 1 / 60], ['kilometre per hour', 'km/h', 1 / 3.6], ['foot per second', 'ft/s', 0.3048], ['mile per hour', 'mph', 0.44704], ['knot', 'kn', 1852 / 3600]],
  Flow: [['cubic metre per second', 'm³/s', 1], ['cubic metre per hour', 'm³/h', 1 / 3600], ['litre per second', 'L/s', 1e-3], ['litre per minute', 'L/min', 1 / 60000], ['US gallon per minute', 'US gpm', 6.30901964e-5], ['cubic foot per minute', 'cfm', 4.71947443e-4]],
  Density: [['kilogram per cubic metre', 'kg/m³', 1], ['gram per cubic centimetre', 'g/cm³', 1e3], ['pound per cubic foot', 'lb/ft³', 16.018463374], ['pound per cubic inch', 'lb/in³', 27679.904710]],
  Angle: [['degree', '°', Math.PI / 180], ['radian', 'rad', 1], ['gradian', 'gon', Math.PI / 200], ['arcminute', "'", Math.PI / 10800], ['arcsecond', '"', Math.PI / 648000], ['revolution', 'rev', 2 * Math.PI]],
  'Rotational speed': [['revolution per minute', 'rpm', 2 * Math.PI / 60], ['radian per second', 'rad/s', 1], ['revolution per second', 'rev/s', 2 * Math.PI], ['degree per second', '°/s', Math.PI / 180]],
  Viscosity: [['pascal second', 'Pa·s', 1], ['centipoise (mPa·s)', 'cP', 1e-3], ['poise', 'P', 0.1]],
  'Kinematic viscosity': [['square metre per second', 'm²/s', 1], ['centistokes (mm²/s)', 'cSt', 1e-6], ['stokes', 'St', 1e-4]],
  Time: [['millisecond', 'ms', 1e-3], ['second', 's', 1], ['minute', 'min', 60], ['hour', 'h', 3600], ['day', 'd', 86400]],
  Temperature: [['Celsius', '°C'], ['Fahrenheit', '°F'], ['kelvin', 'K'], ['Rankine', '°R']]
};
const tempToK = (x, u) => u === '°C' ? x + 273.15 : u === '°F' ? (x - 32) / 1.8 + 273.15 : u === 'K' ? x : x / 1.8;
const tempFromK = (k, u) => u === '°C' ? k - 273.15 : u === '°F' ? (k - 273.15) * 1.8 + 32 : u === 'K' ? k : k * 1.8;
function convertUnit(cat, x, from, to) {
  if (cat === 'Temperature') return tempFromK(tempToK(x, from), to);
  const f = u => UNITS[cat].find(r => r[1] === u)[2];
  return x * f(from) / f(to);
}

tool({
  id: 'unit-converter', name: 'Unit converter', cat: 'conversions', sub: 'Units',
  desc: 'Pick a quantity and type in any unit: every other unit updates at once. Covers 18 quantities from length to viscosity.',
  tags: 'convert metric imperial inch mm psi bar kpa nm lbf ft torque pressure temperature flow gpm hp kw ' + Object.keys(UNITS).join(' ').toLowerCase(),
  render(root) {
    const st = store.get('in.unit-converter', { cat: 'Pressure', u: 'bar', x: '1' });
    root.innerHTML = `<div class="pane"><div class="chips" id="uc-cats" role="tablist">${Object.keys(UNITS).map(c => `<button type="button" class="chip" data-cat="${c}">${c}</button>`).join('')}</div></div><div class="pane"><div class="ulist" id="uc-list"></div></div>`;
    const list = $('#uc-list', root);
    function fill(skip) {
      const x = parseEng(st.x);
      UNITS[st.cat].forEach((r, i) => {
        const el = $('#uc-' + i, root); if (el === skip) return;
        el.value = r[1] === st.u ? st.x : (isFinite(x) ? fmt(convertUnit(st.cat, x, st.u, r[1]), Math.max(6, sig())) : '');
      });
    }
    function build() {
      $$('.chip', root).forEach(b => b.classList.toggle('on', b.dataset.cat === st.cat));
      list.innerHTML = UNITS[st.cat].map((r, i) => `<div class="field"><label class="lab" for="uc-${i}">${r[0]}</label><div class="row"><input id="uc-${i}" type="text" inputmode="decimal" autocomplete="off" data-u="${esc(r[1])}"><span class="unit">${esc(r[1])}</span></div></div>`).join('');
      fill(null);
    }
    root.addEventListener('click', e => { const c = e.target.dataset.cat; if (c) { st.cat = c; st.u = UNITS[c][0][1]; st.x = '1'; store.set('in.unit-converter', st); build(); } });
    root.addEventListener('input', e => { const u = e.target.dataset.u; if (u === undefined) return; st.u = u; st.x = e.target.value; store.set('in.unit-converter', st); fill(e.target); });
    if (!UNITS[st.cat]) { st.cat = 'Pressure'; st.u = 'bar'; st.x = '1'; }
    build();
  }
});
