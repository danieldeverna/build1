---
name: Jarvis
description: A private daily workspace organized around the calendar.
colors:
  light-canvas: "#f3f5f8"
  light-surface: "#ffffff"
  light-ink: "#171e2d"
  light-action: "#1949b3"
  light-action-ink: "#ffffff"
  dark-canvas: "#101318"
  dark-surface: "#181e27"
  dark-ink: "#f2f5fb"
  dark-action: "#a3bbff"
  dark-action-ink: "#101b34"
  modal-scrim: "#080c15a0"
  current-light: "#356309"
  current-dark: "#d4ee94"
  brief-light: "#87501b"
  brief-dark: "#ffd39d"
typography:
  title:
    fontFamily: "Avenir Next, Avenir, Segoe UI, system-ui, sans-serif"
    fontSize: "2.25rem"
    lineHeight: 1.1
    fontWeight: 700
    letterSpacing: "-.038em"
  body:
    fontFamily: "Avenir Next, Avenir, Segoe UI, system-ui, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.5
    fontWeight: 500
  title-small:
    fontSize: "1.75rem"
  display-small:
    fontSize: "2rem"
  display:
    fontSize: "3rem"
  event-title-small:
    fontSize: "1.5rem"
  reading:
    fontSize: "1.25rem"
  control:
    fontSize: ".875rem"
  metadata:
    fontSize: ".75rem"
  compact-navigation:
    fontSize: ".6875rem"
  time:
    fontFamily: "ui-monospace, SF Mono, Cascadia Mono, Consolas, monospace"
    fontSize: ".85rem"
    fontWeight: 500
rounded:
  control: ".45rem"
  surface: ".75rem"
spacing:
  xs: ".25rem"
  sm: ".5rem"
  md: ".75rem"
  lg: "1rem"
  xl: "1.25rem"
  section: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.dark-action}"
    textColor: "{colors.dark-action-ink}"
    rounded: "{rounded.control}"
    height: "2.75rem"
  button-primary-light:
    backgroundColor: "{colors.light-action}"
    textColor: "{colors.light-action-ink}"
    rounded: "{rounded.control}"
    height: "2.75rem"
---

## Overview

Put the current or next commitment at the center of Today. Use the priority rail for decisions about work, with the Morning Brief and week preview one click away. In the evening, keep earlier events available in a disclosure and use the primary space to tell the user whether the day is clear.

## Colors

Use graphite or cool paper for the canvas and a slightly raised neutral for work surfaces. Use cobalt for actions and focus, green for currently active or confirmed states, warm tones for Morning Brief and notices, and red for errors and overdue work. Pair status colors with words. The CSS tokens in `src/app/globals.css` define both themes. The `.dark` selector controls both tokens and utility variants.

## Typography

Use the UI family for reading and controls. Use tabular numerals and reserve monospace for times and compact counts. Give prose in the Morning Brief a measure of at most 70 characters.

## Layout

Keep Today in one column on phones and bring the rail beside the agenda when there is enough width. Use the dedicated Calendar route for the full-day timeline and week or month grids. Keep intentionally wide tables and calendars in labeled, keyboard-reachable scrolling regions. Use the bottom navigation for the highest-frequency phone destinations.

## Elevation & Depth

Use surface tone and borders for separation. Reserve shadows for the modal layer.

## Shapes

Use modest corners for controls and panels. Use a shared 44 px hit area for primary actions and dialog controls.

## Components

Use `.button-primary`, `.button-secondary`, `.status-label`, and the shared `Modal`. Preserve explicit loading, preview, stale, unavailable, and empty states. Modals use the browser’s top layer and return focus on close. Reduce motion by removing nonessential transitions and keeping the same state feedback.

## Do's and Don'ts

Keep individual event and task titles readable at narrow widths. Give real status, deadlines, and next actions visible space. Keep decorative color, shadow, and motion subordinate to the information.
