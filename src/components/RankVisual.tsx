import type { CSSProperties } from "react";
import { Crown, Globe2, Trophy } from "lucide-react";
import type { RankMeta } from "../lib/ranks";

type RankVisualProps = {
  rank: RankMeta;
  size: number;
  className?: string;
};

export function RankVisual({ rank, size, className = "" }: RankVisualProps) {
  if (rank.image) {
    return <img className={className} src={rank.image} alt="" draggable={false} />;
  }

  if (rank.name === "VERSHINA") {
    return (
      <span
        className={`rank-visual-vershina ${className}`}
        style={{ "--rank-visual-size": `${size}px` } as CSSProperties}
        aria-hidden="true"
      >
        <Globe2 className="rank-visual-earth" size={size * 0.72} strokeWidth={1.7} />
        <Trophy className="rank-visual-trophy" size={size * 0.56} strokeWidth={1.8} />
        <Crown className="rank-visual-crown" size={size * 0.38} strokeWidth={1.9} />
      </span>
    );
  }

  const Icon = rank.icon;
  return <Icon className={className} size={size} strokeWidth={1.5} aria-hidden="true" />;
}
