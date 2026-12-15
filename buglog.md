# Bug Log

This file tracks all identified bugs, their status, and the fixes applied to the **Tradecraft** project.

---

## [2026-03-23] - Game Not Loading
- **Bug**: The application fails to load the game world/engine after login.
- **Fix**: Identified a runtime crash caused by missing `vitals` data for existing users in Firestore. Implemented a migration check in the authentication hook to initialize vitals for legacy accounts.
- **Status**: ✅ Fixed (Pending Verification)

---

## [2026-03-20] - Hotbar Floating Above Bottom
- **Bug**: The Minecraft-style hotbar was floating slightly above the bottom of the screen, leaving a visible gap.
- **Fix**: Set `bottom-0` and adjusted borders/rounding to create a "docked" appearance.
- **Status**: ✅ Fixed in v1.3.5

## [2026-03-20] - Mobile Controls Overlapping Hotbar
- **Bug**: The virtual joystick and build button were overlapping with the hotbar on mobile devices.
- **Fix**: Increased the `bottom` offset of the mobile controls container to `bottom-24`.
- **Status**: ✅ Fixed in v1.3.6

## [2026-03-20] - Mobile Controls Position & Layout
- **Bug**: Mobile controls were on the left side and vertically stacked, which was not ergonomic.
- **Fix**: Moved controls to the bottom-right (`right-6`) and changed layout to horizontal (`flex items-center`).
- **Status**: ✅ Fixed in v1.3.7
