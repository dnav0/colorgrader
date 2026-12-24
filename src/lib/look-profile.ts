import { designLook, measureLook } from "@/lib/color"
import type { Profile } from "@/lib/color"
import { loadReferenceImageData } from "@/data/reference-looks"
import type { ReferenceLook } from "@/data/reference-looks"

const profiles = new Map<string, Promise<Profile>>()

/** The grade a look stands for. Each look is measured once per session. */
export function getLookProfile(look: ReferenceLook): Promise<Profile> {
  let profile = profiles.get(look.id)
  if (!profile) {
    profile = look.design
      ? Promise.resolve(designLook(look.design))
      : loadReferenceImageData(look).then(measureLook)
    profile.catch(() => profiles.delete(look.id))
    profiles.set(look.id, profile)
  }
  return profile
}
