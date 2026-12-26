/** Lấy tên hiển thị: ưu tiên họ tên hồ sơ độc giả, sau đó họ tên tài khoản, cuối cùng username. */
export function getDisplayName({ account, user } = {}) {
  return (
    account?.reader?.fullName?.trim() ||
    user?.fullName?.trim() ||
    account?.fullName?.trim() ||
    user?.username ||
    account?.username ||
    ''
  );
}
