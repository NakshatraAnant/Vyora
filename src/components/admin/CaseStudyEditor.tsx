import type { CaseStudy } from "@/lib/case-study";
import { GalleryField, MediaIdField } from "./MediaPicker";
import { Repeater } from "./Repeater";
import { Card, ListInput, TextInput, Toggle } from "./ui";

/** The structured case study. Every part is optional; empty parts don't appear on the site. */
export function CaseStudyEditor({
  value: v,
  onChange,
  concept,
  errors,
}: {
  value: CaseStudy;
  onChange: (v: CaseStudy) => void;
  concept: boolean;
  errors: Record<string, string>;
}) {
  const set = (patch: Partial<CaseStudy>) => onChange({ ...v, ...patch });
  const err = Object.entries(errors).find(([k]) => k.startsWith("caseStudy"))?.[1];
  return (
    <Card title="Case study">
      <div className="space-y-6">
        {err && (
          <p role="alert" className="text-sm text-destructive">
            {err}
          </p>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput
            label="City"
            value={v.city}
            onChange={(city) => set({ city })}
            maxLength={80}
            help={concept ? "Leave empty for concepts." : undefined}
          />
          <TextInput
            label="Duration"
            value={v.duration}
            onChange={(duration) => set({ duration })}
            maxLength={80}
            help={concept ? "Leave empty for concepts." : "For example: 7 months"}
          />
          <TextInput
            label="Budget band"
            value={v.budgetBand}
            onChange={(budgetBand) => set({ budgetBand })}
            maxLength={80}
          />
          <div className="pt-6">
            <Toggle
              label="Client agreed to show the budget"
              checked={v.budgetAuthorised}
              onChange={(budgetAuthorised) => set({ budgetAuthorised })}
              help="Until this is on, the budget stays private."
            />
          </div>
        </div>
        <TextInput
          label="Design concept"
          multiline
          rows={3}
          value={v.concept}
          onChange={(c) => set({ concept: c })}
          maxLength={3000}
          help="Opens the page in large type."
        />
        <ListInput label="Design scope" value={v.scope} onChange={(scope) => set({ scope })} />
        <Repeater
          label="Challenges and solutions"
          items={v.challenges}
          onChange={(challenges) => set({ challenges })}
          empty={{ challenge: "", solution: "" }}
          max={10}
          addLabel="Add a challenge"
        >
          {(x, s) => (
            <>
              <TextInput
                label="Challenge"
                value={x.challenge}
                onChange={(challenge) => s({ challenge })}
                maxLength={600}
              />
              <TextInput
                label="Solution"
                multiline
                rows={3}
                value={x.solution}
                onChange={(solution) => s({ solution })}
                maxLength={1200}
              />
            </>
          )}
        </Repeater>
        <Repeater
          label="Before and after"
          help={
            concept
              ? "For a concept, pair a drawing with its visualisation. Never label an image “before” unless it is a photograph of the real place."
              : "Two images of the same view work best."
          }
          items={v.comparisons}
          onChange={(comparisons) => set({ comparisons })}
          empty={{
            beforeId: null,
            afterId: null,
            beforeLabel: concept ? "Line study" : "Before",
            afterLabel: concept ? "Visualisation" : "After",
            caption: "",
          }}
          max={8}
          addLabel="Add a comparison"
        >
          {(x, s) => (
            <div className="grid gap-4 md:grid-cols-2">
              <MediaIdField
                label="First image"
                value={x.beforeId}
                onChange={(beforeId) => s({ beforeId })}
              />
              <MediaIdField
                label="Second image"
                value={x.afterId}
                onChange={(afterId) => s({ afterId })}
              />
              <TextInput
                label="First label"
                value={x.beforeLabel}
                onChange={(beforeLabel) => s({ beforeLabel })}
                maxLength={40}
              />
              <TextInput
                label="Second label"
                value={x.afterLabel}
                onChange={(afterLabel) => s({ afterLabel })}
                maxLength={40}
              />
              <div className="md:col-span-2">
                <TextInput
                  label="Caption"
                  value={x.caption}
                  onChange={(caption) => s({ caption })}
                  maxLength={200}
                />
              </div>
            </div>
          )}
        </Repeater>
        <Repeater
          label="Timeline"
          help={concept ? "Concepts have no real dates, so leave this empty." : undefined}
          items={v.phases}
          onChange={(phases) => set({ phases })}
          empty={{ title: "", when: "", body: "" }}
          max={14}
          addLabel="Add a phase"
        >
          {(x, s) => (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <TextInput
                  label="Phase"
                  value={x.title}
                  onChange={(title) => s({ title })}
                  maxLength={120}
                />
                <TextInput
                  label="When"
                  value={x.when}
                  onChange={(when) => s({ when })}
                  maxLength={60}
                />
              </div>
              <TextInput
                label="What happened"
                multiline
                rows={2}
                value={x.body}
                onChange={(body) => s({ body })}
                maxLength={800}
              />
            </>
          )}
        </Repeater>
        <Repeater
          label="Material board"
          items={v.materialBoard}
          onChange={(materialBoard) => set({ materialBoard })}
          empty={{ name: "", use: "", imageId: null }}
          max={16}
          addLabel="Add a material"
        >
          {(x, s) => (
            <div className="grid gap-4 md:grid-cols-2">
              <TextInput
                label="Material"
                value={x.name}
                onChange={(name) => s({ name })}
                maxLength={80}
              />
              <TextInput
                label="Where it is used"
                value={x.use}
                onChange={(use) => s({ use })}
                maxLength={160}
              />
              <MediaIdField
                label="Image"
                value={x.imageId}
                onChange={(imageId) => s({ imageId })}
              />
            </div>
          )}
        </Repeater>
        <GalleryField
          label="Floor plans"
          value={v.floorPlanIds}
          onChange={(floorPlanIds) => set({ floorPlanIds })}
        />
        <TextInput
          label="Film"
          value={v.videoUrl}
          onChange={(videoUrl) => set({ videoUrl })}
          error={errors["caseStudy.videoUrl"]}
          help="A YouTube or Vimeo link, or an https link to an .mp4 or .webm file."
        />
      </div>
    </Card>
  );
}
