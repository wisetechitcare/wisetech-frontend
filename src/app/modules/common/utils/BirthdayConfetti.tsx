import { useEffect, useState } from "react";
import { BirthdayBanner, BirthdayPlacement, type BirthdayPerson } from "@/components/common/birthday/BirthdayBanner";
import { celebrate } from "@/ds/effects/celebrate";
import { fetchTodayBirthdays } from "@services/users";
import { canSection } from "@utils/can";
import { useSelector } from "react-redux";
import { useIsMobile } from "@components/navigation/BottomNavigation/useIsMobile";

/**
 * Today's birthdays. Mounted twice: `header` sits in the top bar at every width and fires the confetti;
 * `strip` is an extra card under the bar on phones and tablets, where the bar only has room for a button.
 * The look lives in BirthdayBanner.
 */
const BirthdayCelebration = ({ placement = "header" }: { placement?: "header" | "strip" }) => {
  const [birthdayUsers, setBirthdayUsers] = useState<BirthdayPerson[]>([]);
  const isMobile = useIsMobile();
  const isStrip = placement === "strip";
  const active = isMobile || !isStrip;
  // Re-evaluated when access loads: the header can mount before it, and a one-shot check
  // made then would read "no access" and never celebrate.
  const canSeeBirthdays = useSelector(() => canSection("calendar", "read"));

  useEffect(() => {
    const getAllUsers = async () => {
      // Birthdays belong to the Calendar: Read on it is enough to see the celebration. It used
      // to load the whole user list, which needs People access — so ordinary employees, the
      // birthday person included, got a silent 403 and no confetti.
      if (!active || !canSeeBirthdays) return;
      try {
        // The server already picks today's birthdays (same India clock as the greeting email)
        // and only current employees, so there is nothing left to filter here.
        const res = await fetchTodayBirthdays();
        const todayBirthdayUsers = res?.data?.users || [];

        setBirthdayUsers(todayBirthdayUsers);

        if (todayBirthdayUsers.length && !isStrip) {
          void celebrate({
            emojis: [
              "🎉", "🎂", "🎈", "🍰", "🎁", "🥳", "🕯", "🎊", "🪅", "🎟",
              "🧁", "🍩", "🍫", "🍬", "🍪", "🍦", "🍮", "🎂", "🍫",
              "🍕", "🍔", "🌮", "🍿", "🍟", "🍣", "🍱", "🥟", "🍜", "🍙",
              "🍾", "🥂", "🍷", "🍸", "🍹", "🍺", "🍻", "🥤",
              "🌸", "🌷", "🌼", "🌺", "🌻", "💐",
              "❤️", "💖", "💝", "💘", "💕", "❣️", "😘", "😍", "🥰",
              "💃", "🕺", "🪩", "🙌", "👏", "🤩", "🤗",
              "🎶", "🎵", "🎧", "🎤", "🎸", "🎷", "🥁", "🪘",
              "♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓",
              "✨", "🌟", "🔥", "⚡", "🌈", "🎠", "🎡", "🎢", "🧸", "🪄"
            ],
            emojiSize: 60,
            confettiNumber: 80,
          });
        }
      } catch (err) {
        console.error(err);
      }
    };

    getAllUsers();
  }, [active, isStrip, canSeeBirthdays]);

  if (!active || !birthdayUsers.length) return null;

  return (
    <BirthdayBanner
      people={birthdayUsers}
      placement={isStrip ? BirthdayPlacement.STRIP : BirthdayPlacement.HEADER}
    />
  );
};

export default BirthdayCelebration;
