/******/ (() => { // webpackBootstrap
/******/ 	var __webpack_modules__ = ({

/***/ "./src/eas-extensions/apsiididTabel.jsx"
/*!**********************************************!*\
  !*** ./src/eas-extensions/apsiididTabel.jsx ***!
  \**********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ApsiididTable)
/* harmony export */ });
/* harmony import */ var _wordpress_element__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @wordpress/element */ "@wordpress/element");
/* harmony import */ var _common__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./common */ "./src/eas-extensions/common.js");
/* harmony import */ var react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react/jsx-runtime */ "react/jsx-runtime");




const MIN_YEAR = 1900;
const MAX_YEAR = 2199;
const PLANETS = [{
  name: 'Marss',
  body: 'Mars'
}, {
  name: 'Merkuur',
  body: 'Mercury'
}, {
  name: 'Veenus',
  body: 'Venus'
}, {
  name: 'Maa',
  body: 'Earth'
}, {
  name: 'Jupiter',
  body: 'Jupiter'
}, {
  name: 'Saturn',
  body: 'Saturn'
}, {
  name: 'Uraan',
  body: 'Uranus'
}, {
  name: 'Neptuun',
  body: 'Neptune'
}, {
  name: 'Päike',
  body: 'Sun'
}];
function clamp(value, min, max) {
  const num = Number(value);
  if (Number.isNaN(num)) {
    return min;
  }
  return Math.min(Math.max(num, min), max);
}
function getApsisData(planet, startYear, endYear, tz) {
  // Siia saad hiljem lisada kas astronomy-engine arvutuse
  // või REST API / andmebaasi andmed vastavalt (planet, startYear, endYear, tz).
  return {
    maxDate: '-',
    maxTime: '',
    minDate: '-',
    minTime: ''
  };
}
function ApsiididTable({
  initialStartYear = 2000,
  initialEndYear = 2020,
  initialTz = 'loc'
}) {
  const [startYear, setStartYear] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)(clamp(initialStartYear, MIN_YEAR, MAX_YEAR));
  const [endYear, setEndYear] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)(clamp(initialEndYear, clamp(initialStartYear, MIN_YEAR, MAX_YEAR), MAX_YEAR));
  const [tz, setTz] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)(initialTz);
  function shiftYears(delta) {
    const safeDelta = delta > 0 ? Math.min(delta, MAX_YEAR - endYear) : Math.max(delta, MIN_YEAR - startYear);
    setStartYear(prev => prev + safeDelta);
    setEndYear(prev => prev + safeDelta);
  }
  function handleStartYearChange(e) {
    const nextStart = clamp(e.target.value, MIN_YEAR, endYear);
    setStartYear(nextStart);
  }
  function handleEndYearChange(e) {
    const nextEnd = clamp(e.target.value, startYear, MAX_YEAR);
    setEndYear(nextEnd);
  }
  return /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsxs)("div", {
    className: "eas-apsiidid",
    children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsxs)("div", {
      className: "eas-apsiidid__controls",
      children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("button", {
        type: "button",
        className: "eas-apsiidid__btn",
        title: "10 aastat tagasi",
        "aria-label": "10 aastat tagasi",
        onClick: () => shiftYears(-10),
        children: "\xAB"
      }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("button", {
        type: "button",
        className: "eas-apsiidid__btn",
        title: "1 aasta tagasi",
        "aria-label": "1 aasta tagasi",
        onClick: () => shiftYears(-1),
        children: "\u2039"
      }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsxs)("div", {
        className: "eas-apsiidid__years",
        children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("span", {
          className: "eas-apsiidid__label",
          children: "Aastad:"
        }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("input", {
          type: "number",
          className: "eas-apsiidid__input",
          value: startYear,
          min: MIN_YEAR,
          max: endYear,
          step: "1",
          "aria-label": "Algusaasta",
          onChange: handleStartYearChange
        }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("span", {
          className: "eas-apsiidid__dash",
          children: "\u2013"
        }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("input", {
          type: "number",
          className: "eas-apsiidid__input",
          value: endYear,
          min: startYear,
          max: MAX_YEAR,
          step: "1",
          "aria-label": "L\xF5ppaasta",
          onChange: handleEndYearChange
        })]
      }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsxs)("label", {
        className: "eas-apsiidid__tz",
        children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("span", {
          className: "eas-apsiidid__label",
          children: "Kellaaeg:"
        }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsxs)("select", {
          className: "eas-apsiidid__select",
          value: tz,
          onChange: e => setTz(e.target.value),
          children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("option", {
            value: "loc",
            children: "kohalik"
          }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("option", {
            value: "utc",
            children: "UTC"
          })]
        })]
      }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("button", {
        type: "button",
        className: "eas-apsiidid__btn",
        title: "1 aasta edasi",
        "aria-label": "1 aasta edasi",
        onClick: () => shiftYears(1),
        children: "\u203A"
      }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("button", {
        type: "button",
        className: "eas-apsiidid__btn",
        title: "10 aastat edasi",
        "aria-label": "10 aastat edasi",
        onClick: () => shiftYears(10),
        children: "\xBB"
      })]
    }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("div", {
      className: "eas-apsiidid__table-wrap",
      children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsxs)("table", {
        className: "eas-apsiidid__table",
        children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("thead", {
          children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsxs)("tr", {
            children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("th", {
              className: "eas-apsiidid__th eas-apsiidid__th--planet",
              children: "Planeet"
            }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("th", {
              className: "eas-apsiidid__th",
              children: "Maksimum"
            }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("th", {
              className: "eas-apsiidid__th",
              children: "Miinimum"
            })]
          })
        }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("tbody", {
          children: PLANETS.map(planet => {
            const data = getApsisData(planet, startYear, endYear, tz);
            return /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsxs)("tr", {
              className: "eas-apsiidid__row",
              children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("th", {
                className: "eas-apsiidid__planet",
                children: planet.name
              }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsxs)("td", {
                className: "eas-apsiidid__cell",
                children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("span", {
                  className: "datefield_normal",
                  children: data.maxDate
                }), ' ', /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("span", {
                  className: "timefield_normal",
                  children: data.maxTime
                })]
              }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsxs)("td", {
                className: "eas-apsiidid__cell",
                children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("span", {
                  className: "datefield_normal",
                  children: data.minDate
                }), ' ', /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)("span", {
                  className: "timefield_normal",
                  children: data.minTime
                })]
              })]
            }, planet.body);
          })
        })]
      })
    })]
  });
}

/***/ },

/***/ "./src/eas-extensions/common.js"
/*!**************************************!*\
  !*** ./src/eas-extensions/common.js ***!
  \**************************************/
() {

// ----------
// Väärtused
// ----------
// Kuude nimetused eesti keeles
const months_long_est = ['jaanuar', 'veebruar', 'märts', 'aprill', 'mai', 'juuni', 'juuli', 'august', 'september', 'oktoober', 'november', 'detsember'],
  months_short_est = ['jan', 'veeb', 'mär', 'apr', 'mai', 'jun', 'jul', 'aug', 'sept', 'okt', 'nov', 'dets'],
  // Nädalapäevade nimetused eesti keeles
  weekdays_short_est = ['E', 'T', 'K', 'N', 'R', 'L', 'P'],
  // Taevakehade parameetrid ja nimetused eesti keeles
  bodies_params = {
    'Sun': {
      'noun': 'Päike',
      'gen': 'Päikese',
      'with': 'Päikesega',
      'from': 'Päikesest',
      'r': 695700
    },
    'Mercury': {
      'noun': 'Merkuur',
      'gen': 'Merkuuri',
      'with': 'Merkuuriga',
      'from': 'Merkuurist',
      'r': 2439.7
    },
    'Venus': {
      'noun': 'Veenus',
      'gen': 'Veenuse',
      'with': 'Veenusega',
      'from': 'Veenusest',
      'r': 6051.8
    },
    'Earth': {
      'noun': 'Maa',
      'gen': 'Maa',
      'with': 'Maaga',
      'from': 'Maast',
      'r': 6371.0
    },
    'Moon': {
      'noun': 'Kuu',
      'gen': 'Kuu',
      'with': 'Kuuga',
      'from': 'Kuust',
      'r': 1737.4
    },
    'Mars': {
      'noun': 'Marss',
      'gen': 'Marsi',
      'with': 'Marsiga',
      'from': 'Marsist',
      'r': 3389.5
    },
    'Jupiter': {
      'noun': 'Jupiter',
      'gen': 'Jupiteri',
      'with': 'Jupiteriga',
      'from': 'Jupiterist',
      'r': 69911
    },
    'Saturn': {
      'noun': 'Saturn',
      'gen': 'Saturni',
      'with': 'Saturniga',
      'from': 'Saturnist',
      'r': 58232
    },
    'Uranus': {
      'noun': 'Uraan',
      'gen': 'Uraani',
      'with': 'Uraaniga',
      'from': 'Uraanist',
      'r': 25362
    },
    'Neptune': {
      'noun': 'Neptuun',
      'gen': 'Neptuuni',
      'with': 'Neptuuniga',
      'from': 'Neptuunist',
      'r': 24622
    }
  },
  // Linnade koordinaadid ja vaatleja vaikimisi asukoht
  cities = {
    'estcen': {
      'lon': 24.97,
      'lat': 58.77,
      'elev': 50
    },
    'Haapsalu': {
      'lon': 23.54,
      'lat': 58.94,
      'elev': 5
    },
    'Jõgeva': {
      'lon': 26.40,
      'lat': 58.74,
      'elev': 75
    },
    'Jõhvi': {
      'lon': 27.42,
      'lat': 59.36,
      'elev': 60
    },
    'Kuressaare': {
      'lon': 22.49,
      'lat': 58.25,
      'elev': 5
    },
    'Kärdla': {
      'lon': 22.75,
      'lat': 59.00,
      'elev': 5
    },
    'Mustvee': {
      'lon': 26.95,
      'lat': 58.85,
      'elev': 35
    },
    'Narva': {
      'lon': 28.19,
      'lat': 59.38,
      'elev': 25
    },
    'Paide': {
      'lon': 25.57,
      'lat': 58.88,
      'elev': 60
    },
    'Petseri': {
      'lon': 27.61,
      'lat': 57.81,
      'elev': 85
    },
    'Põlva': {
      'lon': 27.07,
      'lat': 58.06,
      'elev': 65
    },
    'Pärnu': {
      'lon': 24.50,
      'lat': 58.38,
      'elev': 5
    },
    'Rakvere': {
      'lon': 26.36,
      'lat': 59.35,
      'elev': 75
    },
    'Rapla': {
      'lon': 24.80,
      'lat': 59.00,
      'elev': 65
    },
    'Tallinn': {
      'lon': 24.75,
      'lat': 59.44,
      'elev': 10
    },
    'Tartu': {
      'lon': 26.73,
      'lat': 58.38,
      'elev': 35
    },
    'Tõrva': {
      'lon': 25.92,
      'lat': 58.00,
      'elev': 55
    },
    'Valga': {
      'lon': 26.04,
      'lat': 57.78,
      'elev': 65
    },
    'Võru': {
      'lon': 27.00,
      'lat': 57.84,
      'elev': 80
    },
    'Viljandi': {
      'lon': 25.60,
      'lat': 58.37,
      'elev': 80
    }
  },
  constel_params = {
    'For': {
      'noun': 'Ahi',
      'gen': 'Ahju'
    },
    'Pup': {
      'noun': 'Ahter',
      'gen': 'Ahtri'
    },
    'Ara': {
      'noun': 'Altar',
      'gen': 'Altari'
    },
    'Sgr': {
      'noun': 'Ambur',
      'gen': 'Amburi'
    },
    'And': {
      'noun': 'Andromeeda',
      'gen': 'Andromeeda'
    },
    'Com': {
      'noun': 'Bereniike Juuksed',
      'gen': 'Bereniike Juuste'
    },
    'Del': {
      'noun': 'Delfiin',
      'gen': 'Delfiini'
    },
    'Eri': {
      'noun': 'Eriidanus',
      'gen': 'Eriidanuse'
    },
    'Phe': {
      'noun': 'Fööniks',
      'gen': 'Fööniksi'
    },
    'Her': {
      'noun': 'Herkules',
      'gen': 'Herkulese'
    },
    'Equ': {
      'noun': 'Hobu',
      'gen': 'Hobu'
    },
    'Lup': {
      'noun': 'Hunt',
      'gen': 'Hundi'
    },
    'Hya': {
      'noun': 'Hüdra',
      'gen': 'Hüdra'
    },
    'Lyn': {
      'noun': 'Ilves',
      'gen': 'Ilvese'
    },
    'Ind': {
      'noun': 'Indiaanlane',
      'gen': 'Indiaanlase'
    },
    'CVn': {
      'noun': 'Jahipenid',
      'gen': 'Jahipenide'
    },
    'Lep': {
      'noun': 'Jänes',
      'gen': 'Jänese'
    },
    'Ari': {
      'noun': 'Jäär',
      'gen': 'Jäära'
    },
    'Lib': {
      'noun': 'Kaalud',
      'gen': 'Kaalude'
    },
    'Crv': {
      'noun': 'Kaaren',
      'gen': 'Kaarna'
    },
    'Cam': {
      'noun': 'Kaelkirjak',
      'gen': 'Kaelkirjaku'
    },
    'Gem': {
      'noun': 'Kaksikud',
      'gen': 'Kaksikute'
    },
    'Psc': {
      'noun': 'Kalad',
      'gen': 'Kalade'
    },
    'Cap': {
      'noun': 'Kaljukits',
      'gen': 'Kaljukitse'
    },
    'Cha': {
      'noun': 'Kameeleon',
      'gen': 'Kameeleoni'
    },
    'Crt': {
      'noun': 'Karikas',
      'gen': 'Karika'
    },
    'Boo': {
      'noun': 'Karjane',
      'gen': 'Karjase'
    },
    'Cas': {
      'noun': 'Kassiopeia',
      'gen': 'Kassiopeia'
    },
    'Cep': {
      'noun': 'Kefeus',
      'gen': 'Kefeuse'
    },
    'Hor': {
      'noun': 'Kell',
      'gen': 'Kella'
    },
    'Cen': {
      'noun': 'Kentaur',
      'gen': 'Kentauri'
    },
    'Car': {
      'noun': 'Kiil',
      'gen': 'Kiilu'
    },
    'Sct': {
      'noun': 'Kilp',
      'gen': 'Kilbi'
    },
    'Tri': {
      'noun': 'Kolmnurk',
      'gen': 'Kolmnurga'
    },
    'Pyx': {
      'noun': 'Kompass',
      'gen': 'Kompassi'
    },
    'Aql': {
      'noun': 'Kotkas',
      'gen': 'Kotka'
    },
    'Scl': {
      'noun': 'Kujur',
      'gen': 'Kujuri'
    },
    'Dor': {
      'noun': 'Kuldkala',
      'gen': 'Kuldkala'
    },
    'Gru': {
      'noun': 'Kurg',
      'gen': 'Kure'
    },
    'Mus': {
      'noun': 'Kärbes',
      'gen': 'Kärbse'
    },
    'Men': {
      'noun': 'Lavamägi',
      'gen': 'Lavamäe'
    },
    'Vol': {
      'noun': 'Lendkala',
      'gen': 'Lendkala'
    },
    'Dra': {
      'noun': 'Lohe',
      'gen': 'Lohe'
    },
    'Cyg': {
      'noun': 'Luik',
      'gen': 'Luige'
    },
    'Hyi': {
      'noun': 'Lõunahüdra',
      'gen': 'Lõunahüdra'
    },
    'PsA': {
      'noun': 'Lõunakala',
      'gen': 'Lõunakala'
    },
    'TrA': {
      'noun': 'Lõunakolmnurk',
      'gen': 'Lõunakolmnurga'
    },
    'CrA': {
      'noun': 'Lõunakroon',
      'gen': 'Lõunakrooni'
    },
    'Cru': {
      'noun': 'Lõunarist',
      'gen': 'Lõunaristi'
    },
    'Leo': {
      'noun': 'Lõvi',
      'gen': 'Lõvi'
    },
    'Lyr': {
      'noun': 'Lüüra',
      'gen': 'Lüüra'
    },
    'Pic': {
      'noun': 'Maalija',
      'gen': 'Maalija'
    },
    'Ser': {
      'noun': 'Madu',
      'gen': 'Mao'
    },
    'Oph': {
      'noun': 'Maokandja',
      'gen': 'Maokandja'
    },
    'Mic': {
      'noun': 'Mikroskoop',
      'gen': 'Mikroskoobi'
    },
    'Vir': {
      'noun': 'Neitsi',
      'gen': 'Neitsi'
    },
    'Sge': {
      'noun': 'Nool',
      'gen': 'Noole'
    },
    'Oct': {
      'noun': 'Oktant',
      'gen': 'Oktandi'
    },
    'Ori': {
      'noun': 'Orion',
      'gen': 'Orioni'
    },
    'Pav': {
      'noun': 'Paabulind',
      'gen': 'Paabulinnu'
    },
    'Aps': {
      'noun': 'Paradiisilind',
      'gen': 'Paradiisilinnu'
    },
    'Peg': {
      'noun': 'Pegasus',
      'gen': 'Pegasuse'
    },
    'Per': {
      'noun': 'Perseus',
      'gen': 'Perseuse'
    },
    'Ant': {
      'noun': 'Pump',
      'gen': 'Pumba'
    },
    'Vel': {
      'noun': 'Purjed',
      'gen': 'Purjede'
    },
    'CrB': {
      'noun': 'Põhjakroon',
      'gen': 'Põhjakrooni'
    },
    'Vul': {
      'noun': 'Rebane',
      'gen': 'Rebase'
    },
    'Sex': {
      'noun': 'Sekstant',
      'gen': 'Sekstandi'
    },
    'Cir': {
      'noun': 'Sirkel',
      'gen': 'Sirkli'
    },
    'Lac': {
      'noun': 'Sisalik',
      'gen': 'Sisaliku'
    },
    'Sco': {
      'noun': 'Skorpion',
      'gen': 'Skorpioni'
    },
    'CMa': {
      'noun': 'Suur Peni',
      'gen': 'Seeure Peni'
    },
    'UMa': {
      'noun': 'Suur Karu',
      'gen': 'Suure Karu'
    },
    'Tau': {
      'noun': 'Sõnn',
      'gen': 'Sõnni'
    },
    'Tel': {
      'noun': 'Teleskoop',
      'gen': 'Teleskoobi'
    },
    'Tuc': {
      'noun': 'Tuukan',
      'gen': 'Tuukani'
    },
    'Col': {
      'noun': 'Tuvi',
      'gen': 'Tuvi'
    },
    'Cae': {
      'noun': 'Uurits',
      'gen': 'Uuritsa'
    },
    'Cet': {
      'noun': 'Vaal',
      'gen': 'Vaala'
    },
    'Aqr': {
      'noun': 'Veevalaja',
      'gen': 'Veevalaja'
    },
    'Aur': {
      'noun': 'Veomees',
      'gen': 'Veomehe'
    },
    'Nor': {
      'noun': 'Vinkel',
      'gen': 'Vinkli'
    },
    'Cnc': {
      'noun': 'Vähk',
      'gen': 'Vähi'
    },
    'LMi': {
      'noun': 'Väike Lõvi',
      'gen': 'Väikese Lõvi'
    },
    'CMi': {
      'noun': 'Väike Peni',
      'gen': 'Väikese Peni'
    },
    'UMi': {
      'noun': 'Väike Karu',
      'gen': 'Väikese Karu'
    },
    'Ret': {
      'noun': 'Võrk',
      'gen': 'Võrgu'
    },
    'Mon': {
      'noun': 'Ükssarvik',
      'gen': 'Ükssarviku'
    }
  };

// -------------
// Funktsioonid
// -------------
// Viivitus
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Aja ja arvude esitamine

/**
 * Funktsioon aja trükkimiseks eri vormingutes
 * 
 * @arg {Date | AstroTime}  t
 * @arg {bool}              daylabel - kas trükkida päeva nimi (funktsioon dayname)
 * @arg {bool}              date - kas trükkida kuupäev
 * @arg {string}            months - kuu vorming: 'num', 'short', 'long'
 * @arg {bool}              years - kas trükkida aastaarv
 * @arg {string}            year - aastaarvu vorming vorming: 'short', 'long' (ignoreeritakse, kui years=false)
 * @arg {bool}              time - kas trükkida kellaaeg
 * @arg {bool}              secs - kellaaja trükkimine sekundi täpsusega. NB: kui false, siis *ümardatakse lähima* minutini
 * @arg {bool}              tz - kas trükkida ajavöönd
 * 
 * @returns {string}    Vormindatud aeg tekstina
 */
function timeformat(t, daylabel = 'none', date = true, months = 'num', year = true, years = 'long', time = true, secs = true, tz = false, utc = false, zeropad = false) {
  if (t instanceof Astronomy.AstroTime) {
    t = t.date;
  } else if (!t instanceof Date) {
    throw 'timeformat: argument is not Date or AstroTime';
  }

  // Kui sekundeid ei trükita, ümarda aeg lähima minutini
  if (!secs) {
    t = new Date(Math.round(t.getTime() / 60e3) * 60e3);
  }
  let out = '';

  // Päeva nimi
  if (daylabel != 'none') {
    if (daylabel == 'rel') {
      out += dayname(t);
    } else if (daylabel == 'wd') {
      out += weekdays_short_est[((utc ? t.getUTCDay() : t.getDay()) + 6) % 7];
    }
    if ((date || year || time || tz) && out != '') {
      out += daylabel == 'rel' ? ', ' : '&nbsp;&nbsp;';
    }
  }

  // Kuupäev ja kuu
  if (date) {
    const day = utc ? t.getUTCDate() : t.getDate(),
      mon = utc ? t.getUTCMonth() : t.getMonth();
    out += (zeropad ? String(day).padStart(2, '0') : day) + '.';
    if (months == 'num') {
      out += String(mon + 1).padStart(2, '0');
    } else if (months == 'long') {
      out += months_long_est[mon];
    } else if (months == 'short') {
      out += months_short_est[mon];
    }
  }

  // Aastaarv
  if (year) {
    if (date) {
      out += months == 'num' ? '.' : ' ';
    }
    out += utc ? t.getUTCFullYear() : t.getFullYear();
    if (years == 'short') {
      out = out.slice(0, -4) + out.slice(-2);
    }
    ;
  }

  // Kellaaeg
  if (time) {
    if (date || year) {
      out += ' ';
    }
    const hr = utc ? t.getUTCHours() : t.getHours(),
      min = utc ? t.getUTCMinutes() : t.getMinutes();
    out += (zeropad ? String(hr).padStart(2, '0') : hr) + ':' + String(min).padStart(2, '0');
    if (secs) {
      out += ':' + String(utc ? t.getUTCSeconds() : t.getSeconds()).padStart(2, '0');
    }
  }

  // Ajavöönd
  if (tz) {
    if (date || year || time) {
      out += ' ';
    }
    out += 'UTC' + (utc ? '' : tzstring(t));
  }
  return out;
}

/**
 * Funktsioon kuupäeva ISO-vormindamiseks
 * 
 * @arg {Date | AstroTime}  t
 * @returns {string}        Kuupäev kujul yyyy-mm-dd
 */
function datestring(t) {
  if (t instanceof Astronomy.AstroTime) {
    t = t.date;
  } else if (!t instanceof Date) {
    throw 'datestring: argument is not Date or AstroTime';
  }
  return t.toLocaleDateString('sv');
}

/**
 * Funktsioon ajavööndi nihke vormindamiseks
 * 
 * @arg {Date | AstroTime}  t
 * @returns {string}        Ajavöönd kujul ±hh:mm
 */
function tzstring(t) {
  if (t instanceof Astronomy.AstroTime) {
    t = t.date;
  } else if (!t instanceof Date) {
    throw 'datestring: argument is not Date or AstroTime';
  }
  let str = t.toString().split('GMT');
  return str[1].slice(0, 3) + ':' + str[1].slice(3, 5);
}

/**
 * Funktsioon arvuliste väärtuste trükkimiseks eri vormingutes
 * 
 * @arg {number}    n
 * @arg {string}    mode - 'rel' - ümardamine tüvenumbriteni, 'abs' - ümardamine komakohtadeni, 'dms' - kraadid, minutid ja sekundid
 * @arg {number}    digits:
 *                      mode = 'rel' - tüvenumbrite arv, peab olema >1,
 *                      mode = 'abs' - komakohtade arv, võib olla ka negatiivne, nt -2: 2345.63 -> 2300
 *                      mode = 'dms' - 1: kraadi täpsus, 2: kaareminuti täpsus, 3: kaaresekundi täpsus, >3: kaaresekundi komakohad
 * @arg {string}    decimal - kümnendmurru eraldaja
 * 
 * @returns {string}    Vormindatud arv tekstina
 */
function numberformat(n, mode = 'rel', digits = 3, decimal = ',') {
  if (mode == 'rel') {
    return n.toPrecision(digits).replace('.', decimal);
  } else if (mode == 'abs') {
    return n.toFixed(digits).replace('.', decimal);
  } else if (mode == 'dms') {
    if (digits == 1) {
      return n.toFixed(0) + '°';
    } else if (digits > 1) {
      if (digits > 2) {
        n = Math.round(n * 3.6 * 10 ** digits) / 10 ** (digits - 3);
        let s = n % 60;
        let m = (n - s) / 60 % 60;
        let d = (n - s - 60 * m) / 3600;
        return d.toFixed(0) + '°' + Math.abs(m).toFixed(0).padStart(2, ' ') + "'" + Math.abs(s).toFixed(digits - 3).padStart(2, ' ').replace('.', decimal) + '"';
      } else {
        n = Math.round(60 * n);
        let m = n % 60;
        let d = (n - m) / 60;
        return d.toFixed(0) + '°' + Math.abs(m).toFixed(0).padStart(2, ' ') + "'";
      }
    }
  }
}

/**
 * Funktsioon päeva nimetuste jaoks
 * 
 * @arg {Date | AstroTime}  t
 * @returns {string}        'eile', 'täna' või 'homme'
 */
function dayname(t) {
  if (t instanceof Astronomy.AstroTime) {
    t = t.date;
  } else if (!t instanceof Date) {
    throw 'dayname: argument is not Date or AstroTime';
  }
  let today = new Date();
  let yesterday = new Date();
  let tomorrow = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (t.getDate() == today.getDate() && t.getMonth() == today.getMonth() && t.getFullYear() == today.getFullYear()) {
    return 'täna';
  } else if (t.getDate() == yesterday.getDate() && t.getMonth() == yesterday.getMonth() && t.getFullYear() == yesterday.getFullYear()) {
    return 'eile';
  } else if (t.getDate() == tomorrow.getDate() && t.getMonth() == tomorrow.getMonth() && t.getFullYear() == tomorrow.getFullYear()) {
    return 'homme';
  } else {
    return '';
  }
}

/**
 * Funktsioon kuupäevade vahemiku loomiseks. Vahemik luuakse kohaliku aja põhjal, algus- ja lõpphetked on kaasaarvatud.
 * 
 * @arg {Date | AstroTime}  t1 - Vahemiku esimene äär
 * @arg {Date | AstroTime}  t2 - Vahemiku teine äär
 * 
 * @returns {string[]}  List kuupäevadega, formaaditud datestring-funktsiooniga
 */
function daterange(t1, t2) {
  let T1, T2;
  if (t1 instanceof Astronomy.AstroTime) {
    T1 = new Date(t1.date.getTime());
  } else if (t1 instanceof Date) {
    T1 = new Date(t1.getTime());
  } else {
    throw 'dayname: argument t1 is not Date or AstroTime';
  }
  if (t2 instanceof Astronomy.AstroTime) {
    T2 = new Date(t2.date.getTime());
  } else if (t2 instanceof Date) {
    T2 = new Date(t2.getTime());
  } else {
    throw 'dayname: argument t2 is not Date or AstroTime';
  }
  if (T1 > T2) {
    [T2, T1] = [T1, T2];
  }
  T1.setHours(12, 0, 0, 0);
  T2.setHours(12, 0, 0, 0);
  let out = [];
  for (let T = T1; T <= T2; T.setDate(T.getDate() + 1)) {
    out.push(datestring(T));
  }
  return out;
}

// Astronoomilised ja geograafilised väärtused

/**
 * Funktsioon ilmakaarte vormindamiseks
 * 
 * @arg {number}   a
 * @arg {string}   mode - 'num', 'name', 'both'
 * 
 * @returns {string}    asimuut (kraadides, ümardatud täisarvudeni), ilmakaare tähis (N, NE, E, ...) või mõlemad
 */
function cardinal(a, mode = 'both') {
  a = a - 360 * Math.floor(a / 360);
  if (mode == 'num') {
    return a.toFixed(0) + '°';
  } else {
    let dir = '';
    if (a < 67.5 || a > 292.5) {
      dir += 'N';
    } else if (a > 112.5 && a < 247.5) {
      dir += 'S';
    }
    if (a > 22.5 && a < 157.5) {
      dir += 'E';
    } else if (a > 202.5 && a < 337.5) {
      dir += 'W';
    }
    if (mode == 'name') {
      return dir;
    } else if (mode == 'both') {
      return a.toFixed(0) + '° (' + dir + ')';
    }
  }
}

/**
 * Funktsioon taevakeha näeva kõrguse korrigeerimiseks, arvestades atmosfääri refraktsiooni.
 * Arvutus Sæmundssoni (1986) algoritmi põhjal. Arvestatakse vaid positiivset refraktsiooni, R väärtus kahaneb nulli u -5 kraadi kõrgusel
 * 
 * @arg {number} h - objekti geomeetriline kõrgus
 * @arg {number} T - õhutemperatuur (C, vaikimisi 10)
 * @arg {number} P - õhurõhk (kPa, vaikimisi 101)
 * 
 * @returns {number} Refraktsiooniga korrigeeritud kõrgus
 */
function refract(h, T = 10, P = 101) {
  if (h < -5.01) {
    return h;
  } else {
    let R = 1.02 * (P / 101) * (283 / (273 + T)) / Math.tan((h + 10.3 / (h + 5.11)) * Astronomy.DEG2RAD);
    return R > 0 ? h + R / 60 : h;
  }
}

/**
 * Funktsioon kuufaaside nimetamiseks
 * Argumente võib esitada kahel moel: 1) t1 ja loc või 2) t1 ja t2.
 *  1) Veerandfaasi nimetatakse juhul, kui see jääb eelmise ja järgmise põhjapoolse meridiaaniületuse vahele
 *  2) Veerandfaas nimetatakse juhul, kui see jääb vaatlusvahemiku sisse
 * 
 * @arg {Date | AstroTime | ut} t1 - vaatlusaeg või vaatlusvahemiku algus
 * @arg {Date | AstroTime | ut} t2 - vaatlusvahemiku lõpp
 * @arg {Observer}              loc - vaatleja asukoht
 * 
 * @returns {string}            Kuu faasi nimetus
 */
function moonphase(t1, t2 = null, loc = null) {
  let moonperiod_start, moonperiod_end, nextquarter;
  if (t2 == null) {
    moonperiod_start = Astronomy.SearchHourAngle('Moon', loc, 12, t1, -1).time;
    moonperiod_end = Astronomy.SearchHourAngle('Moon', loc, 12, t1, 1).time;
  } else {
    moonperiod_start = Astronomy.MakeTime(t1);
    moonperiod_end = Astronomy.MakeTime(t2);
  }
  nextquarter = Astronomy.SearchMoonQuarter(moonperiod_start);
  if (nextquarter.time >= moonperiod_start && nextquarter.time <= moonperiod_end) {
    if (nextquarter.quarter == 0) {
      return 'kuuloomine';
    } else if (nextquarter.quarter == 1) {
      return 'esimene veerand';
    } else if (nextquarter.quarter == 2) {
      return 'täiskuu';
    } else if (nextquarter.quarter == 3) {
      return 'viimane veerand';
    }
  } else {
    let phaseangle = t2 == null ? Astronomy.MoonPhase(t1) : Astronomy.MoonPhase((t1.ut + t2.ut) / 2);
    if (phaseangle < 90) {
      return 'noorkuu';
    } else if (phaseangle < 180) {
      return 'kasvav kuu';
    } else if (phaseangle < 270) {
      return 'kahanev kuu';
    } else {
      return 'vanakuu';
    }
  }
}

/**
 * Süsüügia - kahe taevakeha näiva asendi info, vaadelduna kolmandalt
 * 
 * @arg {Date | AstroTime | ut} t
 * @arg {string}                body1 - üks vaadeldavatest taevakehadest
 * @arg {string}                body2 - teine vaadeldavatest taevakehadest
 * @arg {string}                obsbody - vaatleja asukoht (vaikimisi Maa)
 * 
 * @returns {object}    Võtmed:
 *                          type - sündmuse liik vaatleja taevakehal: none, occultation_p, occultation_c transit_p, transit_c
 *                          bodies - taevakehad kauguse järjekorras vaatlejast
 *                          dist_a - vaatleja taevakeha keskpunkti kaugus vaadeldavaid taevakehi ühendavast sirgest (km)
 *                          dist_c - kaugus täis- või rõngakujulise varjutuse servani vaatleja taevakeha pinnal (km, undefined, kui vaatleja asub vaadeldavate taevakehade vahel)
 *                          dist_p - kaugus osalise varjutuse servani vaatleja taevakeha pinnal (km, undefined, kui vaatleja asub vaadeldavate taevakehade vahel)
 */
function syzygy(t, body1, body2, obsbody = 'Earth') {
  // Target positions (au)
  const p1 = Astronomy.BackdatePosition(t, obsbody, body1, true),
    p2 = Astronomy.BackdatePosition(t, obsbody, body2, true);

  // Distances and radii (km)
  const d = Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z) * Astronomy.KM_PER_AU,
    d1 = p1.Length() * Astronomy.KM_PER_AU,
    d2 = p2.Length() * Astronomy.KM_PER_AU,
    r1 = bodies_params[body1].r,
    r2 = bodies_params[body2].r,
    ro = bodies_params[obsbody].r,
    axisdist = crossProduct(p1, p2).Length() * Astronomy.KM_PER_AU ** 2 / d;

  // Determine geometry, list object by distance from observer
  let names = [],
    smallfirst,
    // order of target objects
    r,
    R,
    dr,
    dR; // r - smaller radius, R - bigger radius
  if (d1 < d2 && r1 < r2) {
    smallfirst = true;
    names = [body1, body2];
    r = r1;
    R = r2;
    dr = d1;
    dR = d2;
  } else if (d1 > d2 && r1 > r2) {
    smallfirst = true;
    names = [body2, body1];
    r = r2;
    R = r1;
    dr = d2;
    dR = d1;
  } else if (d1 > d2 && r1 < r2) {
    smallfirst = false;
    names = [body2, body1];
    r = r2;
    R = r1;
    dr = d2;
    dR = d1;
  } else {
    smallfirst = false;
    names = [body1, body2];
    r = r1;
    R = r2;
    dr = d1;
    dR = d2;
  }

  // Check if observer is positioned between target bodies (using law of cosines)
  if (Math.acos((d ** 2 + d1 ** 2 - d2 ** 2) / (2 * d * d1)) > Math.PI / 2 || Math.acos((d ** 2 + d2 ** 2 - d1 ** 2) / (2 * d * d2)) > Math.PI / 2) {} else {
    return {
      'type': 'none',
      'bodies': names,
      'dist_a': axisdist,
      'dist_c': undefined,
      'dist_p': undefined
    };
  }

  // Obscuration cone angles
  const partial_angle = Math.asin((R + r) / d),
    central_angle = Math.asin((R - r) / d);

  // Case of smaller body closer than larger (may be occultation or transit)
  if (smallfirst) {
    const xr = Math.sqrt(dr ** 2 - axisdist ** 2);
    let da = axisdist * Math.cos(central_angle) - (xr - r * d / (R - r)) * Math.sin(central_angle) - ro,
      dt = axisdist * Math.cos(central_angle) + (xr - r * d / (R - r)) * Math.sin(central_angle) - ro,
      dp = axisdist * Math.cos(partial_angle) - (xr + r * d / (R + r)) * Math.sin(partial_angle) - ro;

    // Case of central occultation
    if (dt < 0) {
      return {
        'type': 'occultation_c',
        'bodies': names,
        'dist_a': axisdist,
        'dist_c': dt,
        'dist_p': dp
      };
      // Case of central transit 
    } else if (da < 0) {
      return {
        'type': 'transit_c',
        'bodies': names,
        'dist_a': axisdist,
        'dist_c': da,
        'dist_p': dp
      };
    } else if (dp < 0) {
      // Case of partial occultation
      if (r / dr > R / dR) {
        return {
          'type': 'occultation_p',
          'bodies': names,
          'dist_a': axisdist,
          'dist_c': dt,
          'dist_p': dp
        };
        // Case of partial transit
      } else {
        return {
          'type': 'transit_p',
          'bodies': names,
          'dist_a': axisdist,
          'dist_c': da,
          'dist_p': dp
        };
      }
      // Case of no event
    } else {
      return {
        'type': 'none',
        'bodies': names,
        'dist_a': axisdist,
        'dist_c': r / dr > R / dR ? dt : da,
        'dist_p': dp
      };
    }
    // Case of larger body closer than smaller (always occultation)
  } else {
    const xr = Math.sqrt(dR ** 2 - axisdist ** 2);
    let dt = axisdist * Math.cos(central_angle) + (xr + d + r * d / (R - r)) * Math.sin(central_angle) - ro,
      dp = axisdist * Math.cos(partial_angle) - (xr + d - r * d / (R + r)) * Math.sin(partial_angle) - ro;

    // Case of central occultation
    if (dt < 0) {
      return {
        'type': 'occultation_c',
        'bodies': names,
        'dist_a': axisdist,
        'dist_c': dt,
        'dist_p': dp
      };
      // Case of partial occultation
    } else if (dp < 0) {
      return {
        'type': 'occultation_p',
        'bodies': names,
        'dist_a': axisdist,
        'dist_c': dt,
        'dist_p': dp
      };
      // Case of no event
    } else {
      return {
        'type': 'none',
        'bodies': names,
        'dist_a': axisdist,
        'dist_c': dt,
        'dist_p': dp
      };
    }
  }
}

/**
 * Otsing, millal valitud taevakeha ületab tähtkujude piiri. Esialgne otsisamm on 3 tundi.
 * Argumente saab esitada kahel moel:
 *  1) t1 ja t2 - otsitakse piiriületusi t1 ja t2 vahemikus. Kui first=true, tagastatakse ainult esimene
 *  2) t1 - tagastatakse esimene piiriületus alates algusajast (first automaatselt true)
 *  !! TODO 2) ei tööta !!
 * 
 * @arg {string}                body - vaadeldava taevakeha nimetus ('Moon', 'Sun' või üks 8 planeedist)
 * @arg {Date | AstroTime | ut} t1 - otsimisvahemiku algus
 * @arg {Date | AstroTime | ut} t2 - otsimisvahemiku lõpp (valikuline)
 * @arg {boolean}               first - tagasta ainult esimene vahetus (vaikimisi ei)
 * 
 * @returns {Object[]} - tulemuste list, võib sisaldada 0, 1 või enam väärtust.
 *                       Võtmed:
 *                          t - tähtkujupiiri ületamise aeg
 *                          c1 - lähtetähtkuju (IAU lühend)
 *                          c2 - saabumistähtkuju (IAU lühend)
 */
function constelchange(body, first = false, t1, t2 = Infinity, d = 0.125, dtol = 1e-4) {
  let T1 = Astronomy.MakeTime(t1),
    T2 = null,
    v = Astronomy.GeoVector(body, T1, true),
    eq = Astronomy.EquatorFromVector(v),
    c1 = Astronomy.Constellation(eq.ra, eq.dec).symbol,
    c2 = '',
    out = [];
  if (t2 == Infinity) {
    first = true;
  } else {
    T2 = Astronomy.MakeTime(t2);
    if (T1.ut > T2.ut) {
      [T2, T1] = [T1, T2];
    }
    T2 = T2.ut;
  }
  let T = T1.ut;
  do {
    v = Astronomy.GeoVector(body, T + d, true);
    eq = Astronomy.EquatorFromVector(v);
    c2 = Astronomy.Constellation(eq.ra, eq.dec).symbol;
    if (c2 != c1) {
      //console.log(T, T+d, timeformat(Astronomy.MakeTime(T),false,false,'num',false,'short',true,true,false), timeformat(Astronomy.MakeTime(T+d),false,false,'num',false,'short',true,true,false), c1, c2, d, dtol)

      if (d < dtol) {
        return [{
          'time': Astronomy.MakeTime((2 * T + d) / 2),
          'c1': c1,
          'c2': c2
        }];
      } else {
        out.push(constelchange(body, true, T, T + d, d / 10)[0]);
      }
      c1 = c2;
    }
    T += d;
  } while ((out.length == 0 || !first) && T < T2);
  return out;
}

// Matemaatika ja geomeetria

/**
 * Funktsioon taevakehade nurkkauguse leidmiseks
 * Argumendiks võivad olla vektorid, J2000 koordinaadid kraadides kujul [lon, lat] või taevakeha nimi - sel juhul kasutatakse selle Maalt näivat asukohta ajal t
 * 
 * @arg {string | Vector | float[2]}    v1 - esimese taevakeha nimi või vektor või koordinaadid
 * @arg {string | Vector | float[2]}    v2 - teise taevakeha nimi või vektor või koordinaadid
 * @arg {Date | AstroTime | ut}         t - ajahetk (ebavajalik vektorite puhul)
 * 
 * @returns {float}     Nurkkaugus kraadides vahemikus [0, 180]
 */
function angdist(v1, v2, t = null) {
  if (typeof v1 == 'string') {
    v1 = Astronomy.GeoVector(v1, t, true);
  } else if (Array.isArray(v1)) {
    v1 = Astronomy.VectorFromSphere(new Astronomy.Spherical(v1[1], v1[0], 1), t);
  }
  if (typeof v2 == 'string') {
    v2 = Astronomy.GeoVector(v2, t, true);
  } else if (Array.isArray(v2)) {
    v2 = Astronomy.VectorFromSphere(new Astronomy.Spherical(v2[1], v2[0], 1), t);
  }
  return Astronomy.AngleBetween(v1, v2);
}

/**
 * Vektori normeerimine
 * 
 * @arg {Vector}        v - normeeritav vektor
 * @returns {Vector}    Normeeritud vektor
 */
/*function vectorNorm (v) {
    const l = v.Length();
    return new Astronomy.Vector(
        v.x/l,
        v.y/l,
        v.z/l,
        v.t
    )
}*/

/**
 * Vektorkorrutis
 * 
 * @arg {Vector}        a
 * @arg {Vector}        b
 * @returns {Vector}    a ja b vektorkorrutis, t on a.t ja b.t keskmine
 */
function crossProduct(a, b) {
  return new Astronomy.Vector(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x, Astronomy.MakeTime((a.t.ut + b.t.ut) / 2));
}

/**
 * Skalaarkorrutis
 * 
 * @arg {Vector}        a
 * @arg {Vector}        b
 * @returns {float}     a ja b skalaarkorrutis
 */
/*function dotProduct (a, b) {
    return a.x*b.x + a.y*b.y + a.z*b.z
}*/

/**
 * Funktsioon arvulise väärtuse teisendamiseks vahemikust x0-x1 vahemikku y0-y1.
 * Vahemike algus- ja lõppväärtused võivad olla nii negatiivsed kui ka positiivsed ning esimene väärtus võib olla teisest suurem või vastupidi.
 * 
 * @arg {float}     x - interpoleeritav väärtus
 * @arg {float}     x0 - sisendvahemiku esimene väärtus (vastab y0)
 * @arg {float}     x1 - sisendvahemiku teine väärtus (vastab y1)
 * @arg {float}     y0 - väljundvahemiku esimene väärtus (vastab x0)
 * @arg {float}     y1 - väljundvahemiku teine väärtus (vastab x1)
 * @arg {bool}      clip:
 *                      true - väljundväärtus piiratakse vahemikku [y0, y1], ka juhul kui x ei ole vahemikus [x0, x1]
 *                      false - vaikimisi - väljundvahemikku ei piirata
 * 
 * @returns {float} Väljundvahemikku teisendatud väärtus
 */
function interpolate(x, x0, x1, y0, y1, clip = false) {
  y = (y1 - y0) * (x - x0) / (x1 - x0) + y0;
  if (clip) {
    if (y1 > y0) {
      if (y > y1) return y1;else if (y < y0) return y0;else return y;
    } else {
      if (y < y1) return y1;else if (y > y0) return y0;else return y;
    }
  } else return y;
}

/**
 * Kolme x,y koordinaadiga määratud parabooli tipu x-koordinaadi leidmine
 * Kõdunud parabooli olukorda ei kontrollita
 * 
 * @arg {float[3]}  x - kolme parabooli punkti x-koordinaadid
 * @arg {float[3]}  y - kolme parabooli punkti y-koordinaadid
 * 
 * @returns {float} Parabooli tipu x-koordinaat (võib asuda etteantud punktide vahemikus või sellest väljas)
 */
function parapeak_x(x, y) {
  const a = (y[1] - y[0]) * x[2],
    b = (y[0] - y[2]) * x[1],
    c = (y[2] - y[1]) * x[0];
  return 0.5 * (a * x[2] + b * x[1] + c * x[0]) / (a + b + c);
}

/**
 * Funktsioon arvulise väärtuse piiramiseks vahemikku [min, max].
 * Funktsioon eeldab, et min < max, veakontrolli ei ole.
 * 
 * @arg {float}     v - piiratav väärtus
 * @arg {float}     x0 - piiramisvahemiku miinimumväärtus
 * @arg {float}     x1 - piiramisvahemiku maksimumväärtus
 * 
 * @returns {float} Piiratud väärtus
 */
function clamp(v, min, max) {
  return Math.max(min, Math.min(v, max));
}

/**
 * Funktsiooni maksimumide, miinimumide ja nullväärtuste leidmine etteantud vahemikus.
 * Maksimumid ja miinimumid leitakse paraboollähendusega, nullkohad lineaarse lähendusega.
 * Funktsioon otsib alati aja positiivses suunas. Kui T1 > T2, vahetatakse need omavahel ära.
 * 
 * @arg {function}              f - hinnatav funktsioon, peab sõltuma vaid ühest ajaargumendist
 * @arg {Date | AstroTime | ut} T1 - otsitava vahemiku algusaeg
 * @arg {Date | AstroTime | ut} T2 - otsitava vahemiku lõppaeg
 * @arg {string}                type - otsitava ajahetke tüüp:
 *                                  zero - kõik nullväärtused
 *                                  zero_a - nullväärtused, kus funktsioon läbib y-telge tõusvalt
 *                                  zero_d - nullväärtuse, kus funktsioon läbib y-telge langevalt
 *                                  peak - lokaalsed miinimumid ja maksimumid
 *                                  min - lokaalsed miinimumud
 *                                  max - lokaalsed maksimumid
 * @arg {boolean}               res_first:
 *                                  false - (vaikimisi) väljastatakse kõik T1 & T2 vahel leitud hetked
 *                                  true - väljastatakse vaid esimene (T1 lähim) hetk
 * @arg {float}                 init_dt - esmane iteratsioonisammu suurus päevades (vaikimisi (T2-T1)/100, piiratud vahemikku 1 päev kuni 1 h)
 * @arg {float}                 c_tol - koondumistäpsus (vaikimisi u 1 s)
 * @arg {boolean}               iterlimit - maksimaalne iteratsioonide arv iga hetke otsimiseks
 * 
 * @returns {AstroTime | AstroTime[]}   Leitud ajahetked, kui res_first, siis üks aeg, muidu aegade list
 */
function timesearch(f, T1, T2, type, res_first = false, init_dt = null, c_tol = 1e-5, iterlimit = 15) {
  T1 = Astronomy.MakeTime(T1);
  T2 = Astronomy.MakeTime(T2);
  if (T1.ut > T2.ut) {
    [T2, T1] = [T1, T2];
  }
  let dt,
    candidates = [],
    results = [];

  // Esialgse dt sammu määramine, kui pole ette antud
  if (typeof init_dt == 'number') {
    dt = init_dt;
  } else {
    dt = clamp((T2.ut - T1.ut) / 100, 0.04, 1);
  }

  // Miinimumid ja maksimumid
  if (!type.includes('zero')) {
    // Kandidaatide leidmine
    for (let t0 = T1, t1 = T1.AddDays(dt), t2 = t1.AddDays(dt); t1.ut < T2.ut; t0 = t1, t1 = t2, t2 = t2.AddDays(dt)) {
      const f0 = f(t0),
        f1 = f(t1),
        f2 = f(t2);

      // Maksimumid
      if (type != 'min' && f1 > f0 && f1 > f2) {
        candidates.push({
          't': [t0, t1, t2],
          'f': [f0, f1, f2]
        });
        if (res_first) {
          break;
        }
      }
      // Miinimumid
      if (type != 'max' && f1 < f0 && f1 < f2) {
        candidates.push({
          't': [t0, t1, t2],
          'f': [f0, f1, f2]
        });
        if (res_first) {
          break;
        }
      }
    }

    // Täpse väärtuse itereerimine
    for (let c of candidates) {
      let count = 1,
        // Iteratsioonide loendur
        factor = 1; // dt vähendamise tegur

      do {
        tc = Astronomy.MakeTime(parapeak_x(c.t.map(value => value.ut), c.f));

        // Koondumisviga - suurenda dt sammu 2x
        if (tc.ut < c.t[0].ut || tc.ut > c.t[2].ut) {
          factor /= 2;

          // Edukas koondumine
        } else if (Math.abs(tc.ut - c.t[1].ut) < c_tol) {
          if (tc.ut >= T1.ut && tc.ut <= T2.ut) {
            results.push(tc);
          }
          break;
        } else {
          count += 1;

          // Lõpeta kui iteratsioonide hulk on liiga suur
          if (count > iterlimit) {
            console.log("Warning: iteration limit reached: " + timeformat(tc.date) + ', remaining error: ' + numberformat(Math.abs(tc.ut - c.t[1].ut) * 3600 * 24, 'rel', 3) + ' s');
            results.push(tc);
            break;

            // Järgmine iteratsioonisamm
            // (2 x väiksem kui dt on alla u 15 min, muidu 8 korda väiksem)
          } else {
            dt / factor < 1e-2 ? factor *= 2 : factor *= 8;
          }
        }

        // Järgmise iteratsiooni punktid
        c.t = [tc.AddDays(-dt / factor), tc, tc.AddDays(dt / factor)];
        c.f = c.t.map(value => f(value));
      } while (count <= iterlimit);
    }

    // Nullid
  } else {
    // Kandidaatide leidmine
    for (let t0 = T1, t1 = T1.AddDays(dt); t0.ut < T2.ut; t0 = t1, t1 = t0.AddDays(dt)) {
      const f0 = f(t0),
        f1 = f(t1);

      // Tõususõlmed
      if (type != 'zero_d' && f0 < 0 && f1 > 0) {
        candidates.push({
          't': [t0, t1],
          'f': [f0, f1]
        });
        if (res_first) {
          break;
        }
      }
      // Loojangusõlmed
      if (type != 'zero_a' && f0 > 0 && f1 < 0) {
        candidates.push({
          't': [t0, t1],
          'f': [f0, f1]
        });
        if (res_first) {
          break;
        }
      }
    }

    // Täpse väärtuse itereerimine
    for (let c of candidates) {
      let count = 1,
        // Iteratsioonide loendur
        factor = 2; // dt vähendamise tegur

      do {
        tc = Astronomy.MakeTime(interpolate(0, c.f[0], c.f[1], c.t[0].ut, c.t[1].ut));

        /*console.log( count + ' | ' + factor + ' | '
            + timeformat(tc.date) + ' | '
            + numberformat((c.t[1].ut-c.t[0].ut)*3600*12,'rel',3) + ' | '
            + numberformat(c.f[0], 'rel',3) + ' | '
            + numberformat(c.f[1], 'rel',3)
        );*/

        // Koondumisviga - suurenda dt sammu 2x
        if (tc.ut < c.t[0].ut || tc.ut > c.t[1].ut) {
          factor /= 2;

          // Edukas koondumine
        } else if (Math.abs(tc.ut - (c.t[0].ut + c.t[1].ut) / 2) < c_tol) {
          if (tc.ut >= T1.ut && tc.ut <= T2.ut) {
            results.push(tc);
          }
          break;
        } else {
          count += 1;

          // Lõpeta kui iteratsioonide hulk on liiga suur
          if (count > iterlimit) {
            console.log("Warning: iteration limit reached: " + timeformat(tc.date) + ', remaining error: ' + numberformat(Math.abs(tc.ut - (c.t[0].ut + c.t[1].ut) / 2) * 3600 * 24, 'rel', 3) + ' s');
            results.push(tc);
            break;

            // Järgmine iteratsioonisamm
            // (2 x väiksem kui dt on alla u 15 min, muidu 8 korda väiksem)
          } else {
            dt / factor < 1e-2 ? factor *= 2 : factor *= 8;
          }
        }

        // Järgmise iteratsiooni punktid
        c.t = [tc.AddDays(-dt / factor), tc.AddDays(dt / factor)];
        c.f = c.t.map(value => f(value));
      } while (count <= iterlimit);
    }
  }
  if (res_first) {
    return results[0];
  } else {
    return results;
  }
}

/***/ },

/***/ "./src/eas-extensions/edit.js"
/*!************************************!*\
  !*** ./src/eas-extensions/edit.js ***!
  \************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ Edit)
/* harmony export */ });
/* harmony import */ var _wordpress_i18n__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @wordpress/i18n */ "@wordpress/i18n");
/* harmony import */ var _wordpress_block_editor__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @wordpress/block-editor */ "@wordpress/block-editor");
/* harmony import */ var _editor_scss__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ./editor.scss */ "./src/eas-extensions/editor.scss");
/* harmony import */ var _apsiididTabel__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./apsiididTabel */ "./src/eas-extensions/apsiididTabel.jsx");
/* harmony import */ var react_jsx_runtime__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! react/jsx-runtime */ "react/jsx-runtime");
/**
 * Retrieves the translation of text.
 *
 * @see https://developer.wordpress.org/block-editor/reference-guides/packages/packages-i18n/
 */

/**
 * React hook that is used to mark the block wrapper element.
 * It provides all the necessary props like the class name.
 *
 * @see https://developer.wordpress.org/block-editor/reference-guides/packages/packages-block-editor/#useblockprops
 */

/**
 * Lets webpack process CSS, SASS or SCSS files referenced in JavaScript files.
 * Those files can contain any CSS code that gets applied to the editor.
 *
 * @see https://www.npmjs.com/package/@wordpress/scripts#using-css
 */



/**
 * The edit function describes the structure of your block in the context of the
 * editor. This represents what the editor will render when the block is used.
 *
 * @see https://developer.wordpress.org/block-editor/reference-guides/block-api/block-edit-save/#edit
 *
 * @return {Element} Element to render.
 */

function Edit() {
  return /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_4__.jsx)("div", {
    ...(0,_wordpress_block_editor__WEBPACK_IMPORTED_MODULE_1__.useBlockProps)(),
    children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_4__.jsx)(_apsiididTabel__WEBPACK_IMPORTED_MODULE_3__["default"], {})
  });
}

/***/ },

/***/ "./src/eas-extensions/index.js"
/*!*************************************!*\
  !*** ./src/eas-extensions/index.js ***!
  \*************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _wordpress_blocks__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @wordpress/blocks */ "@wordpress/blocks");
/* harmony import */ var _style_scss__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./style.scss */ "./src/eas-extensions/style.scss");
/* harmony import */ var _edit__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ./edit */ "./src/eas-extensions/edit.js");
/* harmony import */ var _save__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./save */ "./src/eas-extensions/save.js");
/* harmony import */ var _block_json__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./block.json */ "./src/eas-extensions/block.json");
/**
 * Registers a new block provided a unique name and an object defining its behavior.
 *
 * @see https://developer.wordpress.org/block-editor/reference-guides/block-api/block-registration/
 */

/**
 * Lets webpack process CSS, SASS or SCSS files referenced in JavaScript files.
 * All files containing `style` keyword are bundled together. The code used
 * gets applied both to the front of your site and to the editor.
 *
 * @see https://www.npmjs.com/package/@wordpress/scripts#using-css
 */





/**
 * Every block starts by registering a new block type definition.
 *
 * @see https://developer.wordpress.org/block-editor/reference-guides/block-api/block-registration/
 */
(0,_wordpress_blocks__WEBPACK_IMPORTED_MODULE_0__.registerBlockType)(_block_json__WEBPACK_IMPORTED_MODULE_4__.name, {
  /**
   * @see ./edit.js
   */
  edit: _edit__WEBPACK_IMPORTED_MODULE_2__["default"],
  /**
   * @see ./save.js
   */
  save: _save__WEBPACK_IMPORTED_MODULE_3__["default"]
});

/***/ },

/***/ "./src/eas-extensions/save.js"
/*!************************************!*\
  !*** ./src/eas-extensions/save.js ***!
  \************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ save)
/* harmony export */ });
/* harmony import */ var _wordpress_block_editor__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @wordpress/block-editor */ "@wordpress/block-editor");
/* harmony import */ var react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! react/jsx-runtime */ "react/jsx-runtime");
/**
 * React hook that is used to mark the block wrapper element.
 * It provides all the necessary props like the class name.
 *
 * @see https://developer.wordpress.org/block-editor/reference-guides/packages/packages-block-editor/#useblockprops
 */


/**
 * The save function defines the way in which the different attributes should
 * be combined into the final markup, which is then serialized by the block
 * editor into `post_content`.
 *
 * @see https://developer.wordpress.org/block-editor/reference-guides/block-api/block-edit-save/#save
 *
 * @return {Element} Element to render.
 */

function save() {
  return /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("div", {
    ..._wordpress_block_editor__WEBPACK_IMPORTED_MODULE_0__.useBlockProps.save({
      className: 'eas-apsiidid-mount'
    })
  });
}

/***/ },

/***/ "./src/eas-extensions/editor.scss"
/*!****************************************!*\
  !*** ./src/eas-extensions/editor.scss ***!
  \****************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
// extracted by mini-css-extract-plugin


/***/ },

/***/ "./src/eas-extensions/style.scss"
/*!***************************************!*\
  !*** ./src/eas-extensions/style.scss ***!
  \***************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
// extracted by mini-css-extract-plugin


/***/ },

/***/ "react/jsx-runtime"
/*!**********************************!*\
  !*** external "ReactJSXRuntime" ***!
  \**********************************/
(module) {

"use strict";
module.exports = window["ReactJSXRuntime"];

/***/ },

/***/ "@wordpress/block-editor"
/*!*************************************!*\
  !*** external ["wp","blockEditor"] ***!
  \*************************************/
(module) {

"use strict";
module.exports = window["wp"]["blockEditor"];

/***/ },

/***/ "@wordpress/blocks"
/*!********************************!*\
  !*** external ["wp","blocks"] ***!
  \********************************/
(module) {

"use strict";
module.exports = window["wp"]["blocks"];

/***/ },

/***/ "@wordpress/element"
/*!*********************************!*\
  !*** external ["wp","element"] ***!
  \*********************************/
(module) {

"use strict";
module.exports = window["wp"]["element"];

/***/ },

/***/ "@wordpress/i18n"
/*!******************************!*\
  !*** external ["wp","i18n"] ***!
  \******************************/
(module) {

"use strict";
module.exports = window["wp"]["i18n"];

/***/ },

/***/ "./src/eas-extensions/block.json"
/*!***************************************!*\
  !*** ./src/eas-extensions/block.json ***!
  \***************************************/
(module) {

"use strict";
module.exports = /*#__PURE__*/JSON.parse('{"$schema":"https://schemas.wp.org/trunk/block.json","apiVersion":3,"name":"create-block/eas-extensions","version":"0.1.0","title":"Eas Extensions","category":"widgets","icon":"smiley","description":"Example block scaffolded with Create Block tool.","example":{},"supports":{"html":false},"textdomain":"eas-extensions","editorScript":"file:./index.js","editorStyle":"file:./index.css","style":"file:./style-index.css","viewScript":"file:./view.js"}');

/***/ }

/******/ 	});
/************************************************************************/
/******/ 	// The module cache
/******/ 	const __webpack_module_cache__ = {};
/******/ 	
/******/ 	// The require function
/******/ 	function __webpack_require__(moduleId) {
/******/ 		// Check if module is in cache
/******/ 		const cachedModule = __webpack_module_cache__[moduleId];
/******/ 		if (cachedModule !== undefined) {
/******/ 			return cachedModule.exports;
/******/ 		}
/******/ 		// Create a new module (and put it into the cache)
/******/ 		const module = __webpack_module_cache__[moduleId] = {
/******/ 			// no module.id needed
/******/ 			// no module.loaded needed
/******/ 			exports: {}
/******/ 		};
/******/ 	
/******/ 		// Execute the module function
/******/ 		if (!(moduleId in __webpack_modules__)) {
/******/ 			delete __webpack_module_cache__[moduleId];
/******/ 			const e = new Error("Cannot find module '" + moduleId + "'");
/******/ 			e.code = 'MODULE_NOT_FOUND';
/******/ 			throw e;
/******/ 		}
/******/ 		__webpack_modules__[moduleId](module, module.exports, __webpack_require__);
/******/ 	
/******/ 		// Return the exports of the module
/******/ 		return module.exports;
/******/ 	}
/******/ 	
/******/ 	// expose the modules object (__webpack_modules__)
/******/ 	__webpack_require__.m = __webpack_modules__;
/******/ 	
/************************************************************************/
/******/ 	/* webpack/runtime/chunk loaded */
/******/ 	(() => {
/******/ 		const deferred = [];
/******/ 		__webpack_require__.O = (result, chunkIds, fn) => {
/******/ 			if(chunkIds) {
/******/ 				deferred.push([chunkIds, fn]);
/******/ 				return;
/******/ 			}
/******/ 			for (var i = 0; i < deferred.length; i++) {
/******/ 				let [chunkIds, fn] = deferred[i];
/******/ 				let fulfilled = true;
/******/ 				for (var j = 0; j < chunkIds.length; j++) {
/******/ 					if (__webpack_require__.O.j(chunkIds[j])) {
/******/ 						chunkIds.splice(j--, 1);
/******/ 					} else {
/******/ 						fulfilled = false;
/******/ 					}
/******/ 				}
/******/ 				if(fulfilled) {
/******/ 					deferred.splice(i--, 1)
/******/ 					const r = fn();
/******/ 					if (r !== undefined) result = r;
/******/ 				}
/******/ 			}
/******/ 			return result;
/******/ 		};
/******/ 	})();
/******/ 	
/******/ 	/* webpack/runtime/define property getters */
/******/ 	// define getter/value functions for harmony exports
/******/ 	__webpack_require__.d = (exports, definition) => {
/******/ 		for(var key in definition) {
/******/ 			if(__webpack_require__.o(definition, key) && !__webpack_require__.o(exports, key)) {
/******/ 				Object.defineProperty(exports, key, { enumerable: true, get: definition[key] });
/******/ 			}
/******/ 		}
/******/ 	};
/******/ 	
/******/ 	/* webpack/runtime/hasOwnProperty shorthand */
/******/ 	__webpack_require__.o = (obj, prop) => (Object.hasOwn(obj, prop));
/******/ 	
/******/ 	/* webpack/runtime/make namespace object */
/******/ 	// define __esModule on exports
/******/ 	__webpack_require__.r = (exports) => {
/******/ 		Object.defineProperties(exports, { [Symbol.toStringTag]: { value: 'Module' }, __esModule: { value: true } });
/******/ 	};
/******/ 	
/******/ 	/* webpack/runtime/jsonp chunk loading */
/******/ 	(() => {
/******/ 		// no baseURI
/******/ 		
/******/ 		// object to store loaded and loading chunks
/******/ 		// undefined = chunk not loaded, null = chunk preloaded/prefetched
/******/ 		// [resolve, reject, Promise] = chunk loading, 0 = chunk loaded
/******/ 		const installedChunks = {
/******/ 			"eas-extensions/index": 0,
/******/ 			"eas-extensions/style-index": 0
/******/ 		};
/******/ 		
/******/ 		// no chunk on demand loading
/******/ 		
/******/ 		// no prefetching
/******/ 		
/******/ 		// no preloaded
/******/ 		
/******/ 		// no HMR
/******/ 		
/******/ 		// no HMR manifest
/******/ 		
/******/ 		__webpack_require__.O.j = (chunkId) => (installedChunks[chunkId] === 0);
/******/ 		
/******/ 		// install a JSONP callback for chunk loading
/******/ 		const webpackJsonpCallback = (parentChunkLoadingFunction, data) => {
/******/ 			let [chunkIds, moreModules, runtime] = data;
/******/ 			// add "moreModules" to the modules object,
/******/ 			// then flag all "chunkIds" as loaded and fire callback
/******/ 			var moduleId, chunkId, i = 0;
/******/ 			if(chunkIds.some((id) => (installedChunks[id] !== 0))) {
/******/ 				for(moduleId in moreModules) {
/******/ 					if(__webpack_require__.o(moreModules, moduleId)) {
/******/ 						__webpack_require__.m[moduleId] = moreModules[moduleId];
/******/ 					}
/******/ 				}
/******/ 				if(runtime) var result = runtime(__webpack_require__);
/******/ 			}
/******/ 			if(parentChunkLoadingFunction) parentChunkLoadingFunction(data);
/******/ 			for(;i < chunkIds.length; i++) {
/******/ 				chunkId = chunkIds[i];
/******/ 				if(__webpack_require__.o(installedChunks, chunkId) && installedChunks[chunkId]) {
/******/ 					installedChunks[chunkId][0]();
/******/ 				}
/******/ 				installedChunks[chunkId] = 0;
/******/ 			}
/******/ 			return __webpack_require__.O(result);
/******/ 		}
/******/ 		
/******/ 		const chunkLoadingGlobal = Array.isArray(globalThis["webpackChunkeas_extensions"]) ? globalThis["webpackChunkeas_extensions"] : (globalThis["webpackChunkeas_extensions"] = []);
/******/ 		chunkLoadingGlobal.forEach(webpackJsonpCallback.bind(null, 0));
/******/ 		chunkLoadingGlobal.push = webpackJsonpCallback.bind(null, chunkLoadingGlobal.push.bind(chunkLoadingGlobal));
/******/ 	})();
/******/ 	
/************************************************************************/
/******/ 	
/******/ 	// startup
/******/ 	// Load entry module and return exports
/******/ 	// This entry module depends on other loaded chunks and execution need to be delayed
/******/ 	let __webpack_exports__ = __webpack_require__.O(undefined, ["eas-extensions/style-index"], () => (__webpack_require__("./src/eas-extensions/index.js")))
/******/ 	__webpack_exports__ = __webpack_require__.O(__webpack_exports__);
/******/ 	
/******/ })()
;
//# sourceMappingURL=index.js.map