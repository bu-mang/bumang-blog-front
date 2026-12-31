import { END_POINTS } from "@/constants/api/endpoints";
import ClientInstance from "@/services/lib/axios";
import type { RevisionList, Revision } from "@/utils/postRevisions";

export async function getRevisions(id: number, signal?: AbortSignal) {
  return (
    await ClientInstance.get<RevisionList>(END_POINTS.POST_REVISIONS(id), {
      signal,
    })
  ).data;
}
export async function getRevision(
  id: number,
  revisionNo: number,
  signal?: AbortSignal,
) {
  return (
    await ClientInstance.get<Revision>(
      END_POINTS.POST_REVISION(id, revisionNo),
      { signal },
    )
  ).data;
}
export async function setRevisionVisibility(
  id: number,
  revisionNo: number,
  body: {
    isPublic: boolean;
    editVersion: number;
    expectedPublicId: number | null;
  },
) {
  return (
    await ClientInstance.patch<{ isPublic: boolean }>(
      END_POINTS.POST_REVISION_VISIBILITY(id, revisionNo),
      body,
    )
  ).data;
}
