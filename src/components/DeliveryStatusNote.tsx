interface Props {
  courierCalledAt?: string | null;
  outForDelivery?: boolean;
  deliveredAt?: string | null;
  compact?: boolean;
}

/** Customer-facing delivery stage: almost ready / out for delivery. */
const DeliveryStatusNote = ({ courierCalledAt, outForDelivery, deliveredAt, compact }: Props) => {
  if (deliveredAt) return null;
  const size = compact ? "text-base" : "text-xl";
  if (outForDelivery) {
    return <p className={`text-center font-bold text-green-500 ${size}`}>המשלוח יצא לדרך! 🛵</p>;
  }
  if (courierCalledAt) {
    return <p className={`text-center font-bold text-primary ${size}`}>המשלוח שלך כמעט מוכן ויוצא לדרך בקרוב</p>;
  }
  return null;
};

export default DeliveryStatusNote;
