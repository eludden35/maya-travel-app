import { currencySymbol, formatMoney, type CurrencyCode } from "@/lib/money";

/** An amount as the protagonist: big whole units, smaller symbol and cents. */
export function BigMoney({ amount, currency }: { amount: number; currency: CurrencyCode }) {
  const text = formatMoney(amount, currency);
  const symbol = currencySymbol(currency);
  const [whole, cents] = text.slice(symbol.length).split(".");
  const long = text.length > 9;
  return (
    <p className="font-display leading-none text-ink">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="flex items-start justify-center tabular-nums">
        <span className={`mt-1 mr-1 text-ember ${long ? "text-2xl" : "text-3xl sm:text-4xl"}`}>
          {symbol}
        </span>
        <span className={long ? "text-5xl sm:text-6xl" : "text-7xl sm:text-8xl"}>{whole}</span>
        {cents ? (
          <span className={`mt-1 ${long ? "text-2xl" : "text-3xl sm:text-4xl"}`}>.{cents}</span>
        ) : null}
      </span>
    </p>
  );
}
