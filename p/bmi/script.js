(function () {
  'use strict';

  /* ---------- Constants ---------- */
  var LB_PER_KG = 2.20462262;
  var CM_PER_IN = 2.54;
  var PREF_KEY = 'bmi-bmr-prefs-v1';

  // BMI scale drawn from 15 to 40
  var SCALE_MIN = 15;
  var SCALE_MAX = 40;

  var LIMITS = {
    age:    { min: 2,  max: 120 },
    cm:     { min: 50, max: 272 },
    kg:     { min: 5,  max: 500 }
  };

  /* ---------- Elements ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var form = $('calc');
  var result = $('result');
  var el = {
    age: $('age'), feet: $('feet'), inches: $('inches'), cm: $('cm'),
    weight: $('weight'), activity: $('activity'),
    heightFt: $('height-ft'), heightCm: $('height-cm'), weightUnit: $('weight-unit')
  };

  var state = { weightUnit: 'kg', heightUnit: 'ft', shown: false };

  /* ---------- Helpers ---------- */
  function num(input) {
    var v = input.value.trim();
    if (v === '') return null;
    var n = Number(v);
    return isFinite(n) ? n : NaN;
  }

  function round(n, d) {
    var f = Math.pow(10, d);
    return Math.round(n * f) / f;
  }

  function fmt(n, d) {
    return n.toLocaleString(undefined, { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  }

  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

  function gender() {
    return form.elements.gender.value === 'female' ? 'female' : 'male';
  }

  function loadPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
      if (p.weightUnit === 'lb') state.weightUnit = 'lb';
      if (p.heightUnit === 'cm') state.heightUnit = 'cm';
    } catch (e) { /* storage unavailable: ignore */ }
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({
        weightUnit: state.weightUnit, heightUnit: state.heightUnit
      }));
    } catch (e) { /* storage unavailable: ignore */ }
  }

  /* ---------- Unit toggles ---------- */
  function setWeightUnit(unit, convert) {
    if (unit === state.weightUnit && convert !== false) return;
    var v = num(el.weight);
    if (convert !== false && v !== null && !isNaN(v)) {
      el.weight.value = unit === 'lb' ? round(v * LB_PER_KG, 1) : round(v / LB_PER_KG, 1);
    }
    state.weightUnit = unit;
    el.weightUnit.textContent = unit;
    el.weight.placeholder = unit === 'kg' ? '75' : '165';
    document.querySelectorAll('[data-unit]').forEach(function (b) {
      var on = b.getAttribute('data-unit') === unit;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    savePrefs();
  }

  function setHeightUnit(unit, convert) {
    if (unit === state.heightUnit && convert !== false) return;
    if (convert !== false) {
      if (unit === 'cm') {
        var f = num(el.feet), i = num(el.inches);
        if (f !== null && !isNaN(f) && !isNaN(i)) {
          el.cm.value = round(((f * 12) + (i || 0)) * CM_PER_IN, 1);
        }
      } else {
        var c = num(el.cm);
        if (c !== null && !isNaN(c)) {
          var totalIn = c / CM_PER_IN;
          var ft = Math.floor(totalIn / 12);
          var inch = round(totalIn - ft * 12, 1);
          if (inch >= 12) { ft += 1; inch = 0; }
          el.feet.value = ft;
          el.inches.value = inch;
        }
      }
    }
    state.heightUnit = unit;
    el.heightFt.hidden = unit === 'cm';
    el.heightCm.hidden = unit !== 'cm';
    document.querySelectorAll('[data-height-unit]').forEach(function (b) {
      var on = b.getAttribute('data-height-unit') === unit;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    savePrefs();
  }

  /* ---------- Validation ---------- */
  function mark(input, bad) {
    input.classList.toggle('invalid', bad);
    if (bad) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function readInputs() {
    var errors = [];
    var bad = [];

    var age = num(el.age);
    if (age === null || isNaN(age) || age < LIMITS.age.min || age > LIMITS.age.max) {
      errors.push('Enter an age between ' + LIMITS.age.min + ' and ' + LIMITS.age.max + '.');
      bad.push(el.age);
    }

    var heightCm = null;
    if (state.heightUnit === 'cm') {
      var c = num(el.cm);
      if (c === null || isNaN(c) || c < LIMITS.cm.min || c > LIMITS.cm.max) {
        errors.push('Enter a height between ' + LIMITS.cm.min + ' and ' + LIMITS.cm.max + ' cm.');
        bad.push(el.cm);
      } else {
        heightCm = c;
      }
    } else {
      var f = num(el.feet), i = num(el.inches);
      var okFeet = f !== null && !isNaN(f) && f >= 1 && f <= 8;
      var okIn = i === null || (!isNaN(i) && i >= 0 && i < 12);
      if (!okFeet || !okIn) {
        errors.push('Enter a height in feet (1 to 8) and inches (0 to 11.9).');
        if (!okFeet) bad.push(el.feet);
        if (!okIn) bad.push(el.inches);
      } else {
        heightCm = (f * 12 + (i || 0)) * CM_PER_IN;
        if (heightCm < LIMITS.cm.min || heightCm > LIMITS.cm.max) {
          errors.push('Enter a height between ' + LIMITS.cm.min + ' and ' + LIMITS.cm.max + ' cm.');
          bad.push(el.feet, el.inches);
          heightCm = null;
        }
      }
    }

    var w = num(el.weight);
    var kg = (w === null || isNaN(w)) ? NaN : (state.weightUnit === 'lb' ? w / LB_PER_KG : w);
    if (isNaN(kg) || kg < LIMITS.kg.min || kg > LIMITS.kg.max) {
      var lo = state.weightUnit === 'lb' ? Math.ceil(LIMITS.kg.min * LB_PER_KG) : LIMITS.kg.min;
      var hi = state.weightUnit === 'lb' ? Math.floor(LIMITS.kg.max * LB_PER_KG) : LIMITS.kg.max;
      errors.push('Enter a weight between ' + lo + ' and ' + hi + ' ' + state.weightUnit + '.');
      bad.push(el.weight);
    }

    [el.age, el.feet, el.inches, el.cm, el.weight].forEach(function (inp) {
      mark(inp, bad.indexOf(inp) !== -1);
    });

    return {
      errors: errors,
      firstBad: bad[0],
      data: errors.length ? null : { age: age, heightCm: heightCm, kg: kg, sex: gender(), pal: parseFloat(el.activity.value) || null }
    };
  }

  /* ---------- Calculations ---------- */
  function bmiCategory(bmi) {
    if (bmi < 18.5) return { name: 'Underweight', idx: 0 };
    if (bmi < 25)   return { name: 'Healthy weight', idx: 1 };
    if (bmi < 30)   return { name: 'Overweight', idx: 2 };
    return { name: 'Obese', idx: 3 };
  }

  // Mifflin-St Jeor equation (the most validated for modern populations)
  function bmr(d) {
    return 10 * d.kg + 6.25 * d.heightCm - 5 * d.age + (d.sex === 'male' ? 5 : -161);
  }

  function pos(bmi) {
    return clamp((bmi - SCALE_MIN) / (SCALE_MAX - SCALE_MIN) * 100, 0, 100);
  }

  function weightText(kg) {
    return state.weightUnit === 'lb'
      ? fmt(kg * LB_PER_KG, 0) + '\u00a0lb'
      : fmt(kg, 1) + '\u00a0kg';
  }

  /* ---------- Rendering ---------- */
  function renderScale(bmi, activeIdx) {
    var segs = '';
    for (var i = 0; i < 4; i++) {
      segs += '<span' + (activeIdx === i ? ' class="active"' : '') + '></span>';
    }
    var ticks = [18.5, 25, 30].map(function (t) {
      return '<span class="tick" style="left:' + pos(t) + '%">' + t + '</span>';
    }).join('');
    return '<div class="scale" role="img" aria-label="BMI ' + fmt(bmi, 1) + ' on a scale from ' + SCALE_MIN + ' to ' + SCALE_MAX + '">' +
      '<div class="scale-bar">' + segs + '</div>' +
      '<span class="marker" style="left:' + pos(bmi) + '%"></span>' + ticks + '</div>';
  }

  function render(d) {
    var h = d.heightCm / 100;
    var bmi = d.kg / (h * h);
    var isAdult = d.age >= 18;
    var cat = bmiCategory(bmi);
    var rate = bmr(d);
    var html = '';

    // BMI
    html += '<div class="stat"><p class="stat-label">Body mass index</p>' +
            '<p class="stat-value">' + fmt(bmi, 1) + '<small>kg/m²</small></p>';
    if (isAdult) {
      html += '<p class="stat-note">Category: <strong>' + cat.name + '</strong></p>' +
              renderScale(bmi, cat.idx);
      var lo = 18.5 * h * h, hi = 24.9 * h * h;
      html += '<p class="stat-note muted">Healthy range for your height: ' +
              weightText(lo) + ' to ' + weightText(hi) + '</p>';
    } else {
      html += '<p class="stat-note muted">Adult BMI categories don’t apply under 18. ' +
              'For children and teens, compare BMI against growth charts for the same age and sex.</p>';
    }
    html += '</div>';

    // BMR
    html += '<div class="stat"><p class="stat-label">Basal metabolic rate</p>' +
            '<p class="stat-value">' + fmt(rate, 0) + '<small>kcal/day</small></p>' +
            '<p class="stat-note muted">Calories your body burns at complete rest.' +
            (isAdult ? '' : ' The formula is designed for adults, so treat this as a rough estimate.') +
            '</p></div>';

    // Maintenance calories
    if (d.pal) {
      html += '<div class="stat"><p class="stat-label">Daily calories to maintain weight</p>' +
              '<p class="stat-value">' + fmt(rate * d.pal, 0) + '<small>kcal/day</small></p>' +
              '<p class="stat-note muted">Your BMR × ' + d.pal + ' for your activity level.</p></div>';
    }

    html += '<p class="disclaimer">These are estimates for general information, not medical advice. ' +
            'BMI doesn’t account for muscle, bone density or body shape. Talk to a health professional about your goals. ' +
            'Everything is calculated on your device; nothing is sent or stored.</p>';

    result.innerHTML = html;
    result.hidden = false;
    // restart the reveal animation each time
    result.style.animation = 'none';
    void result.offsetWidth;
    result.style.animation = '';
    state.shown = true;
  }

  function renderErrors(errors) {
    result.innerHTML = errors.map(function (m) { return '<p class="error">' + m + '</p>'; }).join('');
    result.hidden = false;
    state.shown = false;
  }

  /* ---------- Actions ---------- */
  function calculate(userInitiated) {
    var r = readInputs();
    if (r.errors.length) {
      if (userInitiated) {
        renderErrors(r.errors);
        if (r.firstBad) r.firstBad.focus();
      } else {
        // live-updating while typing: don't nag, just hide stale results
        result.hidden = true;
        state.shown = false;
      }
      return;
    }
    render(r.data);
    if (userInitiated) {
      var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      result.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function clearAll() {
    form.reset();
    [el.age, el.feet, el.inches, el.cm, el.weight].forEach(function (i) { mark(i, false); });
    result.hidden = true;
    result.innerHTML = '';
    state.shown = false;
    el.age.focus();
  }

  /* ---------- Events ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    calculate(true);
  });

  $('clear').addEventListener('click', clearAll);

  document.querySelectorAll('[data-unit]').forEach(function (b) {
    b.addEventListener('click', function () {
      setWeightUnit(b.getAttribute('data-unit'));
      if (state.shown) calculate(false);
    });
  });

  document.querySelectorAll('[data-height-unit]').forEach(function (b) {
    b.addEventListener('click', function () {
      setHeightUnit(b.getAttribute('data-height-unit'));
      if (state.shown) calculate(false);
    });
  });

  // Once a result is showing, keep it in sync as the inputs change
  form.addEventListener('input', function (e) {
    if (e.target.classList && e.target.classList.contains('invalid')) mark(e.target, false);
    if (state.shown) calculate(false);
  });
  form.addEventListener('change', function () { if (state.shown) calculate(false); });

  /* ---------- Init ---------- */
  loadPrefs();
  setWeightUnit(state.weightUnit, false);
  setHeightUnit(state.heightUnit, false);

  /* ---------- Offline support ---------- */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline support is optional */ });
    });
  }
})();
