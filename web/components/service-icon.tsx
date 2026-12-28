import { Icon } from "./icon";
import { testingServices, type ServiceKey } from "./service-catalogue";

export function ServiceIcon({ service, compact = false }: { service: ServiceKey; compact?: boolean }) {
  const { icon, color } = testingServices[service];
  return (
    <span className={`service-icon${compact ? " compact" : ""}`} style={{ color }}>
      <Icon name={icon} size={compact ? 25 : 48} />
    </span>
  );
}
