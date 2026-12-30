/** Builds the seat map for a bus. `row` and `col` are grid positions for drawing. */
function seatLayout(kind) {
  const seats = [];
  if (kind === 'sleeper') {
    // Two decks, each with one berth on the left and two on the right.
    for (const deck of ['lower', 'upper']) {
      for (let row = 1; row <= 6; row += 1) {
        [1, 3, 4].forEach((col, index) => {
          const number = (row - 1) * 3 + index + 1;
          seats.push({
            id: `${deck === 'lower' ? 'L' : 'U'}${number}`,
            deck,
            row,
            col,
            position: index === 0 ? 'single' : index === 1 ? 'aisle' : 'window',
          });
        });
      }
    }
    return seats;
  }
  // Ten rows of two plus two.
  for (let row = 1; row <= 10; row += 1) {
    ['A', 'B', 'C', 'D'].forEach((letter, index) => {
      seats.push({
        id: `${row}${letter}`,
        deck: 'lower',
        row,
        col: index < 2 ? index + 1 : index + 2,
        position: letter === 'A' || letter === 'D' ? 'window' : 'aisle',
      });
    });
  }
  return seats;
}

/** Lower berths cost a little more, because most people want them. */
const seatPrice = (kind, seat, fare) => (kind === 'sleeper' && seat.deck === 'lower' ? fare + 100 : fare);

const seatCount = (kind) => (kind === 'sleeper' ? 36 : 40);

module.exports = { seatLayout, seatPrice, seatCount };
