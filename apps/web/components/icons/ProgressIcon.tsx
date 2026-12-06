import { Icon, type IconProps } from "./Icon";

export function ProgressIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 21h18" />
      <path d="M6 17v-5M12 17V5M18 17v-8" />
    </Icon>
  );
}
