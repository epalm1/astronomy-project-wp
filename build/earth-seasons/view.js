/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/******/ 	var __webpack_modules__ = ({

/***/ "./src/earth-seasons/earthSeasons.jsx"
/*!********************************************!*\
  !*** ./src/earth-seasons/earthSeasons.jsx ***!
  \********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ EarthSeasons)
/* harmony export */ });
/* harmony import */ var _wordpress_element__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @wordpress/element */ "@wordpress/element");
/* harmony import */ var react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! react/jsx-runtime */ "react/jsx-runtime");


const SEASONS = [{
  id: 0,
  label: 'Kevad'
}, {
  id: 1,
  label: 'Suvi'
}, {
  id: 2,
  label: 'Sügis'
}, {
  id: 3,
  label: 'Talv'
}];
const MIN_YEAR = 1900;
const MAX_YEAR = 2199;
const getLocalTimezone = () => {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
};
const formatEvent = (dateString, timezone) => {
  const date = new Date(dateString);

  // Round to the nearest minute.
  const roundedDate = new Date(Math.round(date.getTime() / 60000) * 60000);
  const dateFormatter = new Intl.DateTimeFormat('et-EE', {
    timeZone: timezone,
    weekday: 'short',
    day: '2-digit',
    month: '2-digit'
  });
  const timeFormatter = new Intl.DateTimeFormat('et-EE', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  return {
    date: dateFormatter.format(roundedDate),
    time: timeFormatter.format(roundedDate)
  };
};
const getDefaultStartYear = () => {
  const currentYear = new Date().getFullYear();
  return 5 * Math.floor((currentYear - 2) / 5);
};
function EarthSeasons() {
  const currentYear = new Date().getFullYear();
  const [startYear, setStartYear] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)(getDefaultStartYear());
  const [endYear, setEndYear] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)(getDefaultStartYear() + 9);
  const [startInput, setStartInput] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)(String(getDefaultStartYear()));
  const [endInput, setEndInput] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)(String(getDefaultStartYear() + 9));
  const [timezoneMode, setTimezoneMode] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)('local');
  const [events, setEvents] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)([]);
  const [loading, setLoading] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)(false);
  const [error, setError] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)('');
  const timezone = timezoneMode === 'utc' ? 'UTC' : getLocalTimezone();

  // Keep input fields synchronized with navigation buttons.
  (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useEffect)(() => {
    setStartInput(String(startYear));
    setEndInput(String(endYear));
  }, [startYear, endYear]);

  // Fetch seasons for the selected year range.
  (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useEffect)(() => {
    let cancelled = false;
    const fetchSeasons = async () => {
      setLoading(true);
      setError('');
      try {
        const url = new URL('/wp-json/eas/v1/earth-seasons', window.location.origin);
        url.searchParams.set('start_year', startYear);
        url.searchParams.set('end_year', endYear);
        url.searchParams.set('timezone', timezone);
        const response = await fetch(url.toString());
        if (!response.ok) {
          throw new Error(`API request failed (${response.status})`);
        }
        const data = await response.json();
        if (!cancelled) {
          setEvents(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setEvents([]);
          setError(err.message || 'Season data could not be loaded.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    fetchSeasons();
    return () => {
      cancelled = true;
    };
  }, [startYear, endYear, timezone]);

  // Organize the API events by year and season.
  const seasonsByYear = {};
  events.forEach(event => {
    const year = Number(event.year);
    const season = Number(event.season);
    if (!seasonsByYear[year]) {
      seasonsByYear[year] = [null, null, null, null];
    }
    if (season >= 0 && season <= 3) {
      seasonsByYear[year][season] = event;
    }
  });
  const years = [];
  for (let year = startYear; year <= endYear; year++) {
    years.push(year);
  }

  // Shift the complete year range.
  const shiftYears = amount => {
    const delta = amount > 0 ? Math.min(amount, MAX_YEAR - endYear) : Math.max(amount, MIN_YEAR - startYear);
    setStartYear(startYear + delta);
    setEndYear(endYear + delta);
  };

  // Commit the typed year range.
  const commitYears = () => {
    let newStart = Number(startInput);
    let newEnd = Number(endInput);
    if (!Number.isFinite(newStart)) {
      newStart = startYear;
    }
    if (!Number.isFinite(newEnd)) {
      newEnd = endYear;
    }
    newStart = Math.max(MIN_YEAR, Math.min(MAX_YEAR, Math.floor(newStart)));
    newEnd = Math.max(MIN_YEAR, Math.min(MAX_YEAR, Math.floor(newEnd)));
    if (newStart > newEnd) {
      newEnd = newStart;
    }
    setStartYear(newStart);
    setEndYear(newEnd);
    setStartInput(String(newStart));
    setEndInput(String(newEnd));
  };
  return /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("div", {
    className: "earth-seasons-widget",
    children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("div", {
      className: "earth-seasons-controls",
      children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("button", {
        type: "button",
        className: "earth-seasons-nav",
        title: "10 aastat tagasi",
        onClick: () => shiftYears(-10),
        disabled: startYear <= MIN_YEAR,
        children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("svg", {
          width: "17",
          height: "16",
          viewBox: "0 0 17 16",
          children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("polygon", {
            points: "17,0 17,16 7,8",
            fill: "currentColor"
          }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("polygon", {
            points: "10,0 10,16 0,8",
            fill: "currentColor"
          })]
        })
      }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("button", {
        type: "button",
        className: "earth-seasons-nav",
        title: "1 aasta tagasi",
        onClick: () => shiftYears(-1),
        disabled: startYear <= MIN_YEAR,
        children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("svg", {
          width: "10",
          height: "16",
          viewBox: "0 0 10 16",
          children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("polygon", {
            points: "10,0 10,16 0,8",
            fill: "currentColor"
          })
        })
      }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("div", {
        className: "earth-seasons-center",
        children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("label", {
          className: "earth-seasons-year-label",
          children: ["Aastad:", /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("div", {
            className: "earth-seasons-year-inputs",
            children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("input", {
              type: "number",
              value: startInput,
              min: MIN_YEAR,
              max: endYear,
              onChange: event => setStartInput(event.target.value),
              onBlur: commitYears,
              onKeyDown: event => {
                if (event.key === 'Enter') {
                  event.currentTarget.blur();
                }
              }
            }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("b", {
              children: "\u2013"
            }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("input", {
              type: "number",
              value: endInput,
              min: startYear,
              max: MAX_YEAR,
              onChange: event => setEndInput(event.target.value),
              onBlur: commitYears,
              onKeyDown: event => {
                if (event.key === 'Enter') {
                  event.currentTarget.blur();
                }
              }
            })]
          })]
        }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("label", {
          className: "earth-seasons-tz-label",
          children: ["Kellaaeg:", /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("select", {
            value: timezoneMode,
            onChange: event => setTimezoneMode(event.target.value),
            children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("option", {
              value: "local",
              children: "kohalik"
            }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("option", {
              value: "utc",
              children: "UTC"
            })]
          })]
        })]
      }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("button", {
        type: "button",
        className: "earth-seasons-nav",
        title: "1 aasta edasi",
        onClick: () => shiftYears(1),
        disabled: endYear >= MAX_YEAR,
        children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("svg", {
          width: "10",
          height: "16",
          viewBox: "0 0 10 16",
          children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("polygon", {
            points: "0,0 0,16 10,8",
            fill: "currentColor"
          })
        })
      }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("button", {
        type: "button",
        className: "earth-seasons-nav",
        title: "10 aastat edasi",
        onClick: () => shiftYears(10),
        disabled: endYear >= MAX_YEAR,
        children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("svg", {
          width: "17",
          height: "16",
          viewBox: "0 0 17 16",
          children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("polygon", {
            points: "0,0 0,16 10,8",
            fill: "currentColor"
          }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("polygon", {
            points: "7,0 7,16 17,8",
            fill: "currentColor"
          })]
        })
      })]
    }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("div", {
      className: "earth-seasons-table-wrapper",
      children: [loading && /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("div", {
        className: "earth-seasons-status",
        children: "Loading..."
      }), error && /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("div", {
        className: "earth-seasons-error",
        children: error
      }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("table", {
        className: "earth-seasons-table",
        children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("thead", {
          children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("tr", {
            children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("th", {
              className: "earth-seasons-heading",
              children: "Aasta"
            }), SEASONS.map(season => /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("th", {
              className: "earth-seasons-heading",
              children: season.label
            }, season.id))]
          })
        }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("tbody", {
          children: [years.map(year => {
            const rowEvents = seasonsByYear[year] || [null, null, null, null];
            return /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("tr", {
              className: year === currentYear ? 'currentyear' : '',
              children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("th", {
                className: "earth-seasons-year",
                children: year
              }), rowEvents.map((event, seasonIndex) => /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("td", {
                className: "earth-seasons-cell",
                children: event && /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("span", {
                  className: "earth-season-event",
                  children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("span", {
                    className: "earth-season-date",
                    children: formatEvent(event.time_utc, timezone).date
                  }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("span", {
                    className: "earth-season-time",
                    children: formatEvent(event.time_utc, timezone).time
                  })]
                })
              }, seasonIndex))]
            }, year);
          }), !loading && !error && events.length === 0 && /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("tr", {
            children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("td", {
              colSpan: 5,
              children: "No Earth season data available."
            })
          })]
        })]
      })]
    })]
  });
}

/***/ },

/***/ "react/jsx-runtime"
/*!**********************************!*\
  !*** external "ReactJSXRuntime" ***!
  \**********************************/
(module) {

module.exports = window["ReactJSXRuntime"];

/***/ },

/***/ "@wordpress/element"
/*!*********************************!*\
  !*** external ["wp","element"] ***!
  \*********************************/
(module) {

module.exports = window["wp"]["element"];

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
/************************************************************************/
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
/************************************************************************/
let __webpack_exports__ = {};
// This entry needs to be wrapped in an IIFE because it needs to be isolated against other modules in the chunk.
(() => {
/*!***********************************!*\
  !*** ./src/earth-seasons/view.js ***!
  \***********************************/
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _wordpress_element__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @wordpress/element */ "@wordpress/element");
/* harmony import */ var _earthSeasons__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./earthSeasons */ "./src/earth-seasons/earthSeasons.jsx");
/* harmony import */ var react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react/jsx-runtime */ "react/jsx-runtime");



function mountEarthSeasons() {
  document.querySelectorAll('.earth-seasons-mount').forEach(container => {
    if (container.dataset.mounted === '1') {
      return;
    }
    container.dataset.mounted = '1';
    (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.createRoot)(container).render(/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)(_earthSeasons__WEBPACK_IMPORTED_MODULE_1__["default"], {}));
  });
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountEarthSeasons);
} else {
  mountEarthSeasons();
}
})();

/******/ })()
;
//# sourceMappingURL=view.js.map