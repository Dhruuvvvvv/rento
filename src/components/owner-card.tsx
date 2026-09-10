import { Star, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { User } from "@/lib/types";

interface OwnerCardProps {
  owner: User;
}

export function OwnerCard({ owner }: OwnerCardProps) {
  return (
    <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/50 border border-border">
      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-lg overflow-hidden">
        {owner.avatarUrl ? (
          <img src={owner.avatarUrl} alt={owner.name} className="w-full h-full object-cover" />
        ) : (
          owner.name.charAt(0)
        )}
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <h4 className="font-semibold text-foreground">{owner.name}</h4>
          {owner.verificationStatus === "VERIFIED" && (
            <Badge variant="success" className="gap-1">
              <Shield className="w-3 h-3" />
              Verified
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <Star className="w-3.5 h-3.5 fill-warning text-warning" />
          <span className="font-medium">{owner.rating}</span>
          <span>• {owner.totalReviews} reviews</span>
        </div>
      </div>
    </div>
  );
}
