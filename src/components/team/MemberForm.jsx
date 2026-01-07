import React from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function MemberForm({ artists, initialData, isEditing, onSubmit, isPending }) {
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
    defaultValues: initialData || {
      name: "",
      email: "",
      phone: "",
      artist_id: artists[0]?.id || "",
      instrument_role: "",
      notes: "",
      role: "ArtistMember"
    }
  });

  const artistId = watch("artist_id");
  const role = watch("role");

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-zinc-400">
            Name <span className="text-red-400">*</span>
          </Label>
          <Input
            {...register("name", { required: "Name is required" })}
            placeholder="Full name"
            className="bg-zinc-800 border-zinc-700 text-white"
          />
          {errors.name && (
            <p className="text-xs text-red-400">{errors.name.message}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label className="text-zinc-400">
            Role / Instrument <span className="text-red-400">*</span>
          </Label>
          <Input
            {...register("instrument_role", { required: "Role is required" })}
            placeholder="e.g., Guitar, Vocals"
            className="bg-zinc-800 border-zinc-700 text-white"
          />
          {errors.instrument_role && (
            <p className="text-xs text-red-400">{errors.instrument_role.message}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-zinc-400">
          Artist <span className="text-red-400">*</span>
        </Label>
        <Select value={artistId} onValueChange={(value) => setValue("artist_id", value)}>
          <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
            <SelectValue placeholder="Select artist" />
          </SelectTrigger>
          <SelectContent className="bg-zinc-800 border-zinc-700">
            {artists.map((artist) => (
              <SelectItem key={artist.id} value={artist.id} className="text-zinc-300">
                {artist.stage_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-zinc-400">
            Email {!isEditing && <span className="text-red-400">*</span>}
          </Label>
          <Input
            type="email"
            {...register("email", { 
              required: !isEditing && "Email is required",
              pattern: {
                value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                message: "Invalid email address"
              }
            })}
            placeholder="email@example.com"
            className="bg-zinc-800 border-zinc-700 text-white"
          />
          {errors.email && (
            <p className="text-xs text-red-400">{errors.email.message}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label className="text-zinc-400">Phone</Label>
          <Input
            {...register("phone")}
            placeholder="+1 234 567 8900"
            className="bg-zinc-800 border-zinc-700 text-white"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-zinc-400">Permission Level</Label>
        <Select value={role} onValueChange={(value) => setValue("role", value)}>
          <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-zinc-800 border-zinc-700">
            <SelectItem value="ArtistMember" className="text-zinc-300">
              <div>
                <div className="font-medium">Member</div>
                <div className="text-xs text-zinc-500">Can view and edit projects</div>
              </div>
            </SelectItem>
            <SelectItem value="ArtistAdmin" className="text-zinc-300">
              <div>
                <div className="font-medium">Admin</div>
                <div className="text-xs text-zinc-500">Full management access</div>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label className="text-zinc-400">Notes</Label>
        <Textarea
          {...register("notes")}
          placeholder="Additional notes about this member..."
          className="bg-zinc-800 border-zinc-700 text-white min-h-20"
        />
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="submit" disabled={isPending} className="bg-amber-500 hover:bg-amber-600 text-black">
          {isPending ? "Saving..." : isEditing ? "Save Changes" : "Add & Invite Member"}
        </Button>
      </div>
    </form>
  );
}