import PixelIcon from './PixelIcon';

export default function FridgePanel({ dish, redraw }: { dish: string; redraw: () => void }) {
  return <div className="fridge-menu">
    <div className="fridge-slip">
      <span className="slip-pin" aria-hidden />
      <PixelIcon name={dish === 'Bánh cuốn nóng' ? 'riceRolls' : 'meal'} size={4} />
      <p>Hôm nay đi ăn…</p>
      <h3 className="font-display" aria-live="polite" aria-atomic="true">{dish}</h3>
    </div>
    <button type="button" className="px-btn" onClick={redraw}>Đổi món</button>
  </div>;
}
