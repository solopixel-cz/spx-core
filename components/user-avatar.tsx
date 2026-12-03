import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

function getInitials(name: string): string {
  const parts = name.split(" ").filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (name[0] ?? "?").toUpperCase();
}

interface UserAvatarProps {
  uid: string;
  name: string;
  photoURL?: string | null;
  size?: "default" | "sm" | "lg";
  className?: string;
}

export function UserAvatar({ name, photoURL, size = "default", className }: UserAvatarProps) {
  return (
    <Avatar size={size} className={className}>
      {photoURL && <AvatarImage src={photoURL} alt={name} />}
      <AvatarFallback className="bg-mint-soft font-bold text-teal">
        {getInitials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
