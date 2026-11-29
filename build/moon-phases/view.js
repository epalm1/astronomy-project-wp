/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/******/ 	var __webpack_modules__ = ({

/***/ "./src/moon-phases/moonPhases.jsx"
/*!****************************************!*\
  !*** ./src/moon-phases/moonPhases.jsx ***!
  \****************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MoonPhases)
/* harmony export */ });
/* harmony import */ var _wordpress_element__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @wordpress/element */ "@wordpress/element");
/* harmony import */ var react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! react/jsx-runtime */ "react/jsx-runtime");


const PHASES = [{
  id: 0,
  label: 'New Moon',
  estonian: 'Kuuloomine'
}, {
  id: 1,
  label: 'First Quarter',
  estonian: 'I veerand'
}, {
  id: 2,
  label: 'Full Moon',
  estonian: 'Täiskuu'
}, {
  id: 3,
  label: 'Last Quarter',
  estonian: 'III veerand'
}];
const getLocalTimezone = () => {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
};

// Format the date and time according to the selected timezone.
const formatEvent = (dateString, timezone) => {
  const date = new Date(dateString);
  const dateFormatter = new Intl.DateTimeFormat('et-EE', {
    timeZone: timezone,
    day: '2-digit',
    month: '2-digit',
    weekday: 'short'
  });
  const timeFormatter = new Intl.DateTimeFormat('et-EE', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  return {
    date: dateFormatter.format(date),
    time: timeFormatter.format(date)
  };
};

// Group phases into lunar cycles.
// If the year starts before the first New Moon, those events
// are displayed in a partial row above the first New Moon.
const getTableRows = events => {
  const sortedEvents = [...events].sort((a, b) => new Date(a.time_UTC) - new Date(b.time_UTC));
  const rows = [];
  let currentRow = [null, null, null, null];
  const rowHasEvents = row => row.some(event => event !== null);
  sortedEvents.forEach(event => {
    const phase = Number(event.phase);

    // Start a new row when a New Moon occurs,
    // unless the current row is still empty.
    if (phase === 0 && rowHasEvents(currentRow)) {
      rows.push(currentRow);
      currentRow = [null, null, null, null];
    }
    currentRow[phase] = event;
  });
  if (rowHasEvents(currentRow)) {
    rows.push(currentRow);
  }
  return rows;
};
function MoonPhases() {
  const [year, setYear] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)(new Date().getFullYear());
  const [yearInput, setYearInput] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)(String(year));
  const [timezoneMode, setTimezoneMode] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)('local');
  const [events, setEvents] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)([]);
  const [loading, setLoading] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)(false);
  const [error, setError] = (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useState)('');
  const timezone = timezoneMode === 'utc' ? 'UTC' : getLocalTimezone();

  // Keep the input field synchronized when the year changes
  // using the arrow buttons or after the input is committed.
  (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useEffect)(() => {
    setYearInput(String(year));
  }, [year]);

  // Fetch Moon phase data for the selected year and timezone.
  (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.useEffect)(() => {
    let cancelled = false;
    const fetchMoonPhases = async () => {
      setLoading(true);
      setError('');
      try {
        const url = new URL('/wp-json/eas/v1/moon-phases', window.location.origin);
        url.searchParams.set('year', year);
        url.searchParams.set('timezone', timezone);
        const response = await fetch(url.toString());
        if (!response.ok) {
          throw new Error(`API request failed (${response.status})`);
        }
        const data = await response.json();
        if (!cancelled) {
          setEvents(Array.isArray(data) ? data : data.events || []);
        }
      } catch (err) {
        if (!cancelled) {
          setEvents([]);
          setError(err.message || 'Moon phase data could not be loaded.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    fetchMoonPhases();
    return () => {
      cancelled = true;
    };
  }, [year, timezone]);
  const rows = getTableRows(events);

  // Commit the typed year when the user leaves the input field.
  const commitYear = () => {
    if (yearInput.trim() === '') {
      setYearInput(String(year));
      return;
    }
    const value = Number(yearInput);
    if (!Number.isFinite(value)) {
      setYearInput(String(year));
      return;
    }
    const newYear = Math.min(2199, Math.max(1900, Math.floor(value)));
    setYear(newYear);
    setYearInput(String(newYear));
  };
  return /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("div", {
    className: "moon-phases-widget",
    children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("div", {
      className: "moon-phases-controls",
      children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("button", {
        type: "button",
        className: "moon-phases-nav hoverblock",
        title: "Eelmine aasta",
        onClick: () => setYear(current => Math.max(1900, current - 1)),
        disabled: year <= 1900,
        "aria-label": "Previous year",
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
        className: "moon-phases-center",
        children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("label", {
          className: "moon-phases-year-label",
          htmlFor: "moonphases-year",
          children: ["Aasta:", /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("input", {
            id: "moonphases-year",
            type: "number",
            min: "1900",
            max: "2199",
            step: "1",
            value: yearInput,
            onChange: event => setYearInput(event.target.value),
            onBlur: commitYear,
            onKeyDown: event => {
              if (event.key === 'Enter') {
                event.currentTarget.blur();
              }
            }
          })]
        }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("label", {
          className: "moon-phases-tz-label",
          htmlFor: "moonphases-tz",
          children: ["Kellaaeg:", /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("select", {
            id: "moonphases-tz",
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
        className: "moon-phases-nav hoverblock",
        title: "J\xE4rgmine aasta",
        onClick: () => setYear(current => Math.min(2199, current + 1)),
        disabled: year >= 2199,
        "aria-label": "Next year",
        children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("svg", {
          width: "10",
          height: "16",
          viewBox: "0 0 10 16",
          children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("polygon", {
            points: "0,0 0,16 10,8",
            fill: "currentColor"
          })
        })
      })]
    }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("div", {
      className: "moon-phases-table-wrapper",
      children: [loading && /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("div", {
        className: "moon-phases-status",
        children: "Loading..."
      }), error && /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("div", {
        className: "moon-phases-error",
        children: error
      }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("table", {
        className: "moon-phases-table",
        children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("thead", {
          children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("tr", {
            children: PHASES.map(phase => /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("th", {
              className: "moon-phases-heading",
              children: phase.estonian
            }, phase.id))
          }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("tr", {
            children: PHASES.map(phase => /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("th", {
              className: "moon-phases-icon-heading",
              children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("span", {
                className: "moon-phases-icon",
                children: ['○', '◑', '●', '◐'][phase.id]
              })
            }, phase.id))
          })]
        }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("tbody", {
          children: [rows.map((row, rowIndex) => /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("tr", {
            children: row.map((event, phaseIndex) => /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("td", {
              children: event && /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsxs)("span", {
                className: "moon-phase-event",
                children: [/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("span", {
                  className: "moon-phase-date",
                  children: formatEvent(event.time_UTC, timezone).date
                }), /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("span", {
                  className: "moon-phase-time",
                  children: formatEvent(event.time_UTC, timezone).time
                })]
              })
            }, phaseIndex))
          }, rowIndex)), !loading && !error && rows.length === 0 && /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("tr", {
            children: /*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_1__.jsx)("td", {
              colSpan: 4,
              children: "No Moon phase data available."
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
/*!*********************************!*\
  !*** ./src/moon-phases/view.js ***!
  \*********************************/
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _wordpress_element__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @wordpress/element */ "@wordpress/element");
/* harmony import */ var _moonPhases__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./moonPhases */ "./src/moon-phases/moonPhases.jsx");
/* harmony import */ var react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react/jsx-runtime */ "react/jsx-runtime");



function mountMoonPhases() {
  document.querySelectorAll('.moon-phases-mount').forEach(container => {
    if (container.dataset.mounted === '1') {
      return;
    }
    container.dataset.mounted = '1';
    (0,_wordpress_element__WEBPACK_IMPORTED_MODULE_0__.createRoot)(container).render(/*#__PURE__*/(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_2__.jsx)(_moonPhases__WEBPACK_IMPORTED_MODULE_1__["default"], {}));
  });
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountMoonPhases);
} else {
  mountMoonPhases();
}
})();

/******/ })()
;
//# sourceMappingURL=view.js.map