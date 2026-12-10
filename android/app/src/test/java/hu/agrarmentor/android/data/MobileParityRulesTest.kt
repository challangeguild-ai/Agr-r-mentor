package hu.agrarmentor.android.data
import org.junit.Assert.*
import org.junit.Test
class MobileParityRulesTest {
 @Test fun pendingReviewAndCancelledWorkCannotBeActionable(){
  assertFalse(mobileTaskActionable("open","pending"))
  assertFalse(mobileTaskActionable("submitted",null))
  assertFalse(mobileTaskActionable("cancelled",null))
  assertTrue(mobileTaskActionable("in_progress","rejected"))
  assertTrue(mobileTaskPending("open","pending"))
  assertNull(mobileDueDate("2026-02-30"))
 }
 @Test fun onlyExactPersistedProofIsConfirmation(){
  assertTrue(confirmedMobileProof("submitted","mine","mine"))
  assertTrue(confirmedMobileProof("done","mine","mine"))
  assertFalse(confirmedMobileProof("done","other","mine"))
  assertFalse(confirmedMobileProof("open","mine","mine"))
  assertFalse(confirmedMobileProof("submitted",null,"mine"))
 }
 @Test fun invalidGpsCoordinatesAreRejected(){
  val now=System.currentTimeMillis()
  assertTrue(GpsTaskPosition(47.5,19.1,10f,now).isFresh(now))
  assertFalse(GpsTaskPosition(Double.NaN,19.1,10f,now).isFresh(now))
  assertFalse(GpsTaskPosition(91.0,19.1,10f,now).isFresh(now))
  assertFalse(GpsTaskPosition(47.5,19.1,10f,now-900001).isFresh(now))
 }
}
