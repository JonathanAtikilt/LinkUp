import type { PlayerSummary } from "@/lib/api";
import { PlayerVisualCard } from "@/components/PlayerAvatar";

interface Props {
  player: PlayerSummary;
  onRemove?: () => void;
}

export function PlayerCard({ player, onRemove }: Props) {
  return (
    <PlayerVisualCard
      name={player.name}
      club={player.club}
      position={player.position}
      archetype={player.archetype}
      imageUrl={player.imageUrl}
      size="md"
      onRemove={onRemove}
    />
  );
}
