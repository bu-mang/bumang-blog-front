import { useAuth } from "@/contexts/AuthContext";
import {
  canReadLevel,
  isAccessLevel,
  type AccessLevel,
} from "@/utils/postVisibility";

export const useCheckPermission = (bodyLevel: AccessLevel) => {
  const { user } = useAuth();
  const viewer = isAccessLevel(user?.role) ? user.role : "public";
  return canReadLevel(viewer, bodyLevel);
};
