/** Short distances on the phone and in the car use feet, then tenths of a mile. */
export function streetDistance(metres) {
  return metres < 160
    ? Math.max(10, Math.round(metres / 3.048) * 10) + ' ft'
    : (metres / 1609.344).toFixed(1) + ' mi';
}
